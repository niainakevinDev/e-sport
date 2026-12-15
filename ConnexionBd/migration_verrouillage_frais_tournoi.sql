-- =====================================================================
--  MIGRATION : verrouillage des frais, du type et du nombre maximum
--  de participants d'un tournoi dès qu'il y a des inscrits.
--
--  À exécuter UNE FOIS sur une base existante :
--      psql -d tournois -f migration_verrouillage_frais_tournoi.sql
--
--  Pourquoi ?
--   - Les joueurs paient les frais en vigueur au moment de leur inscription.
--     Or terminer_tournoi() (cagnotte) et annuler_tournoi() (remboursement)
--     relisent les frais ACTUELS du tournoi : les modifier après des
--     inscriptions fausse les montants.
--   - Abaisser max_participants sous le nombre d'inscrits rend le tournoi
--     incohérent.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Frais de participation et type : figés dès le premier participant
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_tournoi_frais_verrouilles() RETURNS trigger AS $$
BEGIN
    IF (NEW.frais_participation IS DISTINCT FROM OLD.frais_participation
        OR NEW.id_type IS DISTINCT FROM OLD.id_type)
       AND EXISTS (SELECT 1 FROM participe WHERE id_tournoi = OLD.id_tournoi) THEN
        RAISE EXCEPTION
            'Frais et type non modifiables : le tournoi % a déjà des participants',
            OLD.id_tournoi;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tournoi_frais_verrouilles ON tournoi;
CREATE TRIGGER tournoi_frais_verrouilles
    BEFORE UPDATE OF frais_participation, id_type ON tournoi
    FOR EACH ROW EXECUTE FUNCTION trg_tournoi_frais_verrouilles();

-- ---------------------------------------------------------------------
-- 2. max_participants : ne peut pas descendre sous le nombre d'inscrits
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_tournoi_max_coherent() RETURNS trigger AS $$
DECLARE
    v_nb INT;
BEGIN
    IF NEW.max_participants IS DISTINCT FROM OLD.max_participants THEN
        SELECT COUNT(*) INTO v_nb FROM participe WHERE id_tournoi = OLD.id_tournoi;
        IF NEW.max_participants < v_nb THEN
            RAISE EXCEPTION
                'max_participants (%) ne peut pas être inférieur au nombre d''inscrits (%)',
                NEW.max_participants, v_nb;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tournoi_max_coherent ON tournoi;
CREATE TRIGGER tournoi_max_coherent
    BEFORE UPDATE OF max_participants ON tournoi
    FOR EACH ROW EXECUTE FUNCTION trg_tournoi_max_coherent();

-- ---------------------------------------------------------------------
-- 3. inscrire_tournoi : verrouiller la ligne du tournoi dès la lecture
--    (FOR UPDATE). Ainsi une inscription et une modification des frais
--    simultanées passent l'une après l'autre : le joueur est toujours
--    débité du montant réellement en vigueur, et le trigger ci-dessus
--    voit bien l'inscription.
--    Seule la ligne marquée "-- MODIFIÉ" diffère de la version d'origine.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION inscrire_tournoi(p_id_user INT, p_id_tournoi INT, p_id_jeu_ff VARCHAR)
RETURNS void AS $$
DECLARE
    v_tournoi tournoi%ROWTYPE;
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_user AND statut = 'actif' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_user;
    END IF;

    SELECT * INTO v_tournoi FROM tournoi WHERE id_tournoi = p_id_tournoi FOR UPDATE;  -- MODIFIÉ
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;
    IF v_tournoi.statut <> 'ouvert' THEN
        RAISE EXCEPTION 'Tournoi % non ouvert aux inscriptions (statut : %)', p_id_tournoi, v_tournoi.statut;
    END IF;

    INSERT INTO participe (id_user, id_tournoi, id_jeu_ff)
    VALUES (p_id_user, p_id_tournoi, p_id_jeu_ff);   -- échoue si doublon ou tournoi complet

    IF v_tournoi.frais_participation > 0 THEN
        INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
        VALUES (p_id_user, 'participation', -v_tournoi.frais_participation, p_id_tournoi);
    END IF;
END;
$$ LANGUAGE plpgsql;

COMMIT;

-- =====================================================================
--  Vérification (à lancer à la main, optionnel) :
--
--  -- tournoi 1 avec au moins un inscrit :
--  UPDATE tournoi SET frais_participation = 5 WHERE id_tournoi = 1;
--      -> ERREUR : Frais et type non modifiables ...
--  UPDATE tournoi SET max_participants = 1 WHERE id_tournoi = 1;
--      -> ERREUR : max_participants (1) ne peut pas être inférieur ...
--  UPDATE tournoi SET date_debut = now() + interval '2 days' WHERE id_tournoi = 1;
--      -> OK (la date reste modifiable)
-- =====================================================================
