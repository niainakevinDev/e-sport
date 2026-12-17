-- =====================================================================
--  MIGRATION V2 : comptes Free Fire (3 max, 1 principal)
--                 + équipes permanentes (duo / squad) avec invitations
--                 + modes de tournoi (solo / duo / squad)
--
--  AVANT DE LANCER :
--    1) Sauvegarde :   pg_dump -U postgres tournois > sauvegarde.sql
--    2) Compare tes fonctions actuelles avec celles remplacées ici :
--           \sf inscrire_tournoi
--           \sf annuler_tournoi
--       (écrites à partir de schema_tournois.sql ; si tu les as modifiées,
--        reporte tes changements ou envoie-moi le résultat de \sf)
--    3) Lancer :   psql -U postgres -d tournois -f migration_v2_equipes_compte_ff.sql
--
--  Une seule transaction : si une étape échoue, RIEN n'est appliqué.
--  Ne lance PAS l'ancienne migration_compte_ff_equipes.sql : elle est remplacée.
--
--  ATTENTION : inscrire_tournoi passe de 3 paramètres à 2 (le compte FF
--  principal est utilisé). Adapte l'API juste après la migration.
-- =====================================================================

SET client_encoding TO 'UTF8';

BEGIN;

-- ---------------------------------------------------------------------
-- 0. PRÉ-VÉRIFICATION : un identifiant FF ne doit pas être partagé par
--    plusieurs utilisateurs (sinon on pourrait usurper un compte).
-- ---------------------------------------------------------------------
DO $$
DECLARE
    v_dup TEXT;
BEGIN
    SELECT string_agg(id_jeu_ff, ', ') INTO v_dup
    FROM (
        SELECT id_jeu_ff FROM participe
        GROUP BY id_jeu_ff
        HAVING COUNT(DISTINCT id_user) > 1
    ) d;

    IF v_dup IS NOT NULL THEN
        RAISE EXCEPTION
            'Migration annulée : ces identifiants FF sont utilisés par plusieurs utilisateurs : %. Corrige participe.id_jeu_ff puis relance.',
            v_dup;
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- 1. MODES (solo / duo / squad) : dimension séparée du type (niveau/prix)
-- ---------------------------------------------------------------------
CREATE TABLE mode_tournoi (
    code        VARCHAR(10) PRIMARY KEY,
    taille_min  INT NOT NULL,
    taille_max  INT NOT NULL,
    CHECK (taille_min >= 1 AND taille_max >= taille_min)
);

INSERT INTO mode_tournoi (code, taille_min, taille_max) VALUES
    ('solo',  1, 1),
    ('duo',   2, 2),
    ('squad', 3, 4);

-- Les tournois existants deviennent "solo"
ALTER TABLE tournoi
    ADD COLUMN mode VARCHAR(10) NOT NULL DEFAULT 'solo'
    REFERENCES mode_tournoi(code);

-- Le mode d'un tournoi ne change plus dès qu'il y a des inscrits
CREATE FUNCTION trg_tournoi_mode_fige() RETURNS trigger AS $$
BEGIN
    IF NEW.mode IS DISTINCT FROM OLD.mode
       AND EXISTS (SELECT 1 FROM participe WHERE id_tournoi = OLD.id_tournoi) THEN
        RAISE EXCEPTION
            'Le mode du tournoi % ne peut plus changer : des joueurs sont déjà inscrits',
            OLD.id_tournoi;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tournoi_mode_fige
    BEFORE UPDATE OF mode ON tournoi
    FOR EACH ROW EXECUTE FUNCTION trg_tournoi_mode_fige();

-- ---------------------------------------------------------------------
-- 2. COMPTES FREE FIRE : 3 maximum par joueur, 1 seul "principal"
-- ---------------------------------------------------------------------
CREATE TABLE compte_ff (
    id_compteff     INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_user         INT NOT NULL REFERENCES utilisateur(id_user),
    identifiant_ff  VARCHAR(50) NOT NULL UNIQUE
                    CHECK (length(btrim(identifiant_ff)) > 0),   -- l'ID du joueur dans le jeu
    pseudo          VARCHAR(50),                                  -- pseudo en jeu (optionnel)
    est_principal   BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_compte_ff_user ON compte_ff (id_user);

-- Reprise des données existantes : chaque (joueur, id_jeu_ff) déjà utilisé
-- devient un compte ; le plus récemment utilisé devient le principal.
INSERT INTO compte_ff (id_user, identifiant_ff)
SELECT DISTINCT id_user, id_jeu_ff FROM participe;

UPDATE compte_ff c
SET est_principal = true
FROM (
    SELECT DISTINCT ON (id_user) id_user, id_jeu_ff
    FROM participe
    ORDER BY id_user, created_at DESC
) dernier
WHERE c.id_user = dernier.id_user AND c.identifiant_ff = dernier.id_jeu_ff;

-- Un seul compte principal par joueur (créé APRÈS la reprise)
CREATE UNIQUE INDEX uq_compte_ff_principal
    ON compte_ff (id_user) WHERE est_principal;

-- À la création : max 3 comptes ; le 1er compte devient automatiquement principal
CREATE FUNCTION trg_compte_ff_creation() RETURNS trigger AS $$
DECLARE
    v_nb INT;
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = NEW.id_user FOR UPDATE;
    SELECT COUNT(*) INTO v_nb FROM compte_ff WHERE id_user = NEW.id_user;
    IF v_nb >= 3 THEN
        RAISE EXCEPTION
            'Limite atteinte : un utilisateur peut avoir 3 comptes Free Fire au maximum';
    END IF;
    NEW.est_principal := (v_nb = 0);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER compte_ff_creation
    BEFORE INSERT ON compte_ff
    FOR EACH ROW EXECUTE FUNCTION trg_compte_ff_creation();

-- Modification : pas de changement de propriétaire ; l'identifiant est
-- figé dès que le compte a servi dans un tournoi (le pseudo reste modifiable)
CREATE FUNCTION trg_compte_ff_immuable() RETURNS trigger AS $$
BEGIN
    IF NEW.id_user <> OLD.id_user THEN
        RAISE EXCEPTION 'Un compte Free Fire ne peut pas changer de propriétaire';
    END IF;
    IF NEW.identifiant_ff <> OLD.identifiant_ff
       AND EXISTS (SELECT 1 FROM participe WHERE id_compteff = OLD.id_compteff) THEN
        RAISE EXCEPTION
            'Identifiant non modifiable : ce compte a déjà servi dans un tournoi (le pseudo reste modifiable)';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER compte_ff_immuable
    BEFORE UPDATE ON compte_ff
    FOR EACH ROW EXECUTE FUNCTION trg_compte_ff_immuable();

-- Suppression : refusée si déjà utilisé dans un tournoi, ou si c'est le
-- principal alors qu'il existe d'autres comptes
CREATE FUNCTION trg_compte_ff_suppression() RETURNS trigger AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM participe WHERE id_compteff = OLD.id_compteff) THEN
        RAISE EXCEPTION 'Ce compte Free Fire a déjà servi dans un tournoi : suppression impossible';
    END IF;
    IF OLD.est_principal
       AND EXISTS (SELECT 1 FROM compte_ff
                   WHERE id_user = OLD.id_user AND id_compteff <> OLD.id_compteff) THEN
        RAISE EXCEPTION 'Définis un autre compte principal avant de supprimer celui-ci';
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER compte_ff_suppression
    BEFORE DELETE ON compte_ff
    FOR EACH ROW EXECUTE FUNCTION trg_compte_ff_suppression();

-- ---------------------------------------------------------------------
-- 3. ÉQUIPES PERMANENTES, MEMBRES, INVITATIONS
-- ---------------------------------------------------------------------
CREATE TABLE equipe (
    id_equipe    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom          VARCHAR(50) NOT NULL CHECK (length(btrim(nom)) > 0),
    mode         VARCHAR(10) NOT NULL REFERENCES mode_tournoi(code)
                 CHECK (mode <> 'solo'),                -- une équipe est duo ou squad
    id_chef      INT NOT NULL REFERENCES utilisateur(id_user),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    dissoute_le  TIMESTAMPTZ                            -- dissolution = suppression logique (historique conservé)
);

-- Un chef n'a pas deux équipes actives du même nom
CREATE UNIQUE INDEX uq_equipe_nom_chef
    ON equipe (id_chef, lower(nom)) WHERE dissoute_le IS NULL;

CREATE INDEX idx_equipe_chef ON equipe (id_chef);

-- Membres actuels (le chef en fait partie)
CREATE TABLE equipe_membre (
    id_equipe   INT NOT NULL REFERENCES equipe(id_equipe),
    id_user     INT NOT NULL REFERENCES utilisateur(id_user),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id_equipe, id_user)
);

CREATE INDEX idx_equipe_membre_user ON equipe_membre (id_user);

CREATE TABLE equipe_invitation (
    id_invitation  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_equipe      INT NOT NULL REFERENCES equipe(id_equipe),
    id_invite      INT NOT NULL REFERENCES utilisateur(id_user),
    statut         VARCHAR(12) NOT NULL DEFAULT 'en_attente'
                   CHECK (statut IN ('en_attente', 'acceptee', 'refusee', 'annulee')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    repondu_le     TIMESTAMPTZ
);

-- Une seule invitation en attente par (équipe, joueur)
CREATE UNIQUE INDEX uq_invitation_en_attente
    ON equipe_invitation (id_equipe, id_invite) WHERE statut = 'en_attente';

CREATE INDEX idx_invitation_invite ON equipe_invitation (id_invite, statut);

-- ---------------------------------------------------------------------
-- 4. PARTICIPE : compte FF utilisé + équipe éventuelle
--    (le résultat — place et gain — reste dans participe)
-- ---------------------------------------------------------------------
ALTER TABLE participe ADD COLUMN id_compteff INT;

UPDATE participe p
SET id_compteff = c.id_compteff
FROM compte_ff c
WHERE c.id_user = p.id_user AND c.identifiant_ff = p.id_jeu_ff;

ALTER TABLE participe ALTER COLUMN id_compteff SET NOT NULL;

ALTER TABLE participe
    ADD CONSTRAINT participe_compteff_fkey
    FOREIGN KEY (id_compteff) REFERENCES compte_ff(id_compteff);

-- Un même compte FF ne joue pas deux fois dans le même tournoi
ALTER TABLE participe
    ADD CONSTRAINT uq_participe_compteff UNIQUE (id_tournoi, id_compteff);

-- NULL = joueur solo ; sinon : équipe avec laquelle il joue
ALTER TABLE participe
    ADD COLUMN id_equipe INT REFERENCES equipe(id_equipe);

CREATE INDEX idx_participe_equipe   ON participe (id_equipe) WHERE id_equipe IS NOT NULL;
CREATE INDEX idx_participe_compteff ON participe (id_compteff);

-- L'ancienne colonne id_jeu_ff est recopiée automatiquement depuis le compte FF
-- (l'API actuelle continue de la lire ; on la supprimera dans une migration ultérieure)
CREATE FUNCTION trg_participe_sync_jeu_ff() RETURNS trigger AS $$
BEGIN
    SELECT identifiant_ff INTO NEW.id_jeu_ff
    FROM compte_ff WHERE id_compteff = NEW.id_compteff;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER participe_sync_jeu_ff
    BEFORE INSERT OR UPDATE OF id_compteff ON participe
    FOR EACH ROW EXECUTE FUNCTION trg_participe_sync_jeu_ff();

-- Dans une équipe, SEUL le chef reçoit une place (donc le gain)
CREATE FUNCTION trg_participe_place_chef() RETURNS trigger AS $$
BEGIN
    IF NEW.id_place IS NOT NULL
       AND NEW.id_equipe IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM equipe
                       WHERE id_equipe = NEW.id_equipe AND id_chef = NEW.id_user) THEN
        RAISE EXCEPTION
            'Seul le chef d''équipe peut recevoir une place (joueur %)', NEW.id_user;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER participe_place_chef
    BEFORE INSERT OR UPDATE OF id_place, id_equipe ON participe
    FOR EACH ROW EXECUTE FUNCTION trg_participe_place_chef();

-- ---------------------------------------------------------------------
-- 5. FONCTIONS UTILITAIRES
-- ---------------------------------------------------------------------

-- Utilisateur existant et actif (sinon erreur)
CREATE FUNCTION exiger_utilisateur_actif(p_id_user INT) RETURNS void AS $$
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_user AND statut = 'actif';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_user;
    END IF;
END;
$$ LANGUAGE plpgsql STABLE;

-- Une équipe est "engagée" si elle joue dans un tournoi encore ouvert :
-- on ne touche alors plus à sa composition.
CREATE FUNCTION equipe_engagee(p_id_equipe INT) RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1
        FROM participe p JOIN tournoi t ON t.id_tournoi = p.id_tournoi
        WHERE p.id_equipe = p_id_equipe AND t.statut = 'ouvert'
    );
$$ LANGUAGE sql STABLE;

-- ---------------------------------------------------------------------
-- 6. COMPTE FF PRINCIPAL
--    (création / modification / suppression des comptes = requêtes simples
--     côté API : les triggers ci-dessus appliquent les règles)
-- ---------------------------------------------------------------------
CREATE FUNCTION definir_compte_principal(p_id_user INT, p_id_compteff INT) RETURNS void AS $$
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_user FOR UPDATE;   -- sérialise les changements

    PERFORM 1 FROM compte_ff WHERE id_compteff = p_id_compteff AND id_user = p_id_user;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Compte Free Fire % introuvable pour l''utilisateur %', p_id_compteff, p_id_user;
    END IF;

    UPDATE compte_ff SET est_principal = false
    WHERE id_user = p_id_user AND est_principal AND id_compteff <> p_id_compteff;

    UPDATE compte_ff SET est_principal = true WHERE id_compteff = p_id_compteff;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 7. FONCTIONS MÉTIER : ÉQUIPES
--    Convention de verrous : on verrouille TOUJOURS l'équipe en premier
--    (évite les blocages croisés entre deux fonctions).
-- ---------------------------------------------------------------------

-- 7.1 Créer une équipe (le créateur en est le chef et le 1er membre)
CREATE FUNCTION creer_equipe(p_id_chef INT, p_nom VARCHAR, p_mode VARCHAR) RETURNS INT AS $$
DECLARE
    v_nom VARCHAR := btrim(p_nom);
    v_id  INT;
BEGIN
    PERFORM exiger_utilisateur_actif(p_id_chef);
    IF v_nom IS NULL OR v_nom = '' THEN
        RAISE EXCEPTION 'Le nom de l''équipe est obligatoire';
    END IF;
    IF p_mode NOT IN ('duo', 'squad') THEN
        RAISE EXCEPTION 'Mode d''équipe invalide : % (duo ou squad)', p_mode;
    END IF;

    INSERT INTO equipe (nom, mode, id_chef)
    VALUES (v_nom, p_mode, p_id_chef)
    RETURNING id_equipe INTO v_id;                 -- doublon de nom -> 409

    INSERT INTO equipe_membre (id_equipe, id_user) VALUES (v_id, p_id_chef);
    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- 7.2 Modifier le nom et/ou le mode (NULL = inchangé). Réservé au chef.
CREATE FUNCTION modifier_equipe(p_id_chef INT, p_id_equipe INT,
                                p_nom VARCHAR, p_mode VARCHAR) RETURNS void AS $$
DECLARE
    v_eq      equipe%ROWTYPE;
    v_max     INT;
    v_nb      INT;
    v_attente INT;
BEGIN
    SELECT * INTO v_eq FROM equipe WHERE id_equipe = p_id_equipe FOR UPDATE;
    IF NOT FOUND OR v_eq.dissoute_le IS NOT NULL THEN
        RAISE EXCEPTION 'Équipe % introuvable ou dissoute', p_id_equipe;
    END IF;
    IF v_eq.id_chef <> p_id_chef THEN
        RAISE EXCEPTION 'Seul le chef peut modifier l''équipe %', p_id_equipe;
    END IF;

    IF p_nom IS NOT NULL THEN
        IF btrim(p_nom) = '' THEN
            RAISE EXCEPTION 'Le nom de l''équipe ne peut pas être vide';
        END IF;
        UPDATE equipe SET nom = btrim(p_nom) WHERE id_equipe = p_id_equipe;   -- doublon -> 409
    END IF;

    IF p_mode IS NOT NULL AND p_mode <> v_eq.mode THEN
        IF p_mode NOT IN ('duo', 'squad') THEN
            RAISE EXCEPTION 'Mode d''équipe invalide : % (duo ou squad)', p_mode;
        END IF;
        IF equipe_engagee(p_id_equipe) THEN
            RAISE EXCEPTION 'L''équipe % joue dans un tournoi ouvert : mode non modifiable', p_id_equipe;
        END IF;

        SELECT taille_max INTO v_max FROM mode_tournoi WHERE code = p_mode;
        SELECT COUNT(*) INTO v_nb FROM equipe_membre WHERE id_equipe = p_id_equipe;
        SELECT COUNT(*) INTO v_attente FROM equipe_invitation
        WHERE id_equipe = p_id_equipe AND statut = 'en_attente';

        IF v_nb + v_attente > v_max THEN
            RAISE EXCEPTION
                'Passage en % impossible : % membre(s) + % invitation(s) en attente pour % place(s) maximum. Retire des membres ou annule des invitations.',
                p_mode, v_nb, v_attente, v_max;
        END IF;

        UPDATE equipe SET mode = p_mode WHERE id_equipe = p_id_equipe;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- 7.3 Inviter un joueur (par son pseudo). Réservé au chef.
CREATE FUNCTION inviter_equipe(p_id_chef INT, p_id_equipe INT, p_username VARCHAR) RETURNS INT AS $$
DECLARE
    v_eq      equipe%ROWTYPE;
    v_invite  INT;
    v_max     INT;
    v_nb      INT;
    v_attente INT;
    v_id      INT;
BEGIN
    SELECT * INTO v_eq FROM equipe WHERE id_equipe = p_id_equipe FOR UPDATE;
    IF NOT FOUND OR v_eq.dissoute_le IS NOT NULL THEN
        RAISE EXCEPTION 'Équipe % introuvable ou dissoute', p_id_equipe;
    END IF;
    IF v_eq.id_chef <> p_id_chef THEN
        RAISE EXCEPTION 'Seul le chef peut inviter dans l''équipe %', p_id_equipe;
    END IF;
    PERFORM exiger_utilisateur_actif(p_id_chef);

    SELECT id_user INTO v_invite FROM utilisateur
    WHERE username = p_username AND statut = 'actif';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur "%" introuvable ou inactif', p_username;
    END IF;
    IF v_invite = p_id_chef THEN
        RAISE EXCEPTION 'Tu ne peux pas t''inviter toi-même';
    END IF;
    IF EXISTS (SELECT 1 FROM equipe_membre WHERE id_equipe = p_id_equipe AND id_user = v_invite) THEN
        RAISE EXCEPTION '"%" est déjà membre de l''équipe', p_username;
    END IF;
    IF EXISTS (SELECT 1 FROM equipe_invitation
               WHERE id_equipe = p_id_equipe AND id_invite = v_invite AND statut = 'en_attente') THEN
        RAISE EXCEPTION 'Une invitation est déjà en attente pour "%"', p_username;
    END IF;

    SELECT taille_max INTO v_max FROM mode_tournoi WHERE code = v_eq.mode;
    SELECT COUNT(*) INTO v_nb FROM equipe_membre WHERE id_equipe = p_id_equipe;
    SELECT COUNT(*) INTO v_attente FROM equipe_invitation
    WHERE id_equipe = p_id_equipe AND statut = 'en_attente';
    IF v_nb + v_attente >= v_max THEN
        RAISE EXCEPTION 'Équipe complète (membres + invitations en attente : % sur %)',
            v_nb + v_attente, v_max;
    END IF;

    INSERT INTO equipe_invitation (id_equipe, id_invite)
    VALUES (p_id_equipe, v_invite)
    RETURNING id_invitation INTO v_id;
    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- 7.4 Accepter ou refuser une invitation (par l'invité)
CREATE FUNCTION repondre_invitation(p_id_user INT, p_id_invitation INT, p_accepter BOOLEAN)
RETURNS void AS $$
DECLARE
    v_id_equipe INT;
    v_eq        equipe%ROWTYPE;
    v_inv       equipe_invitation%ROWTYPE;
    v_max       INT;
    v_nb        INT;
BEGIN
    SELECT id_equipe INTO v_id_equipe FROM equipe_invitation WHERE id_invitation = p_id_invitation;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invitation % introuvable', p_id_invitation;
    END IF;

    SELECT * INTO v_eq FROM equipe WHERE id_equipe = v_id_equipe FOR UPDATE;     -- équipe d'abord
    SELECT * INTO v_inv FROM equipe_invitation WHERE id_invitation = p_id_invitation FOR UPDATE;

    IF v_inv.id_invite <> p_id_user THEN
        RAISE EXCEPTION 'Invitation % introuvable', p_id_invitation;            -- ne révèle rien
    END IF;
    IF v_inv.statut <> 'en_attente' THEN
        RAISE EXCEPTION 'Invitation % déjà traitée (statut : %)', p_id_invitation, v_inv.statut;
    END IF;

    IF NOT p_accepter THEN
        UPDATE equipe_invitation SET statut = 'refusee', repondu_le = now()
        WHERE id_invitation = p_id_invitation;
        RETURN;
    END IF;

    PERFORM exiger_utilisateur_actif(p_id_user);
    IF v_eq.dissoute_le IS NOT NULL THEN
        RAISE EXCEPTION 'L''équipe % est dissoute', v_eq.id_equipe;
    END IF;

    SELECT taille_max INTO v_max FROM mode_tournoi WHERE code = v_eq.mode;
    SELECT COUNT(*) INTO v_nb FROM equipe_membre WHERE id_equipe = v_eq.id_equipe;
    IF v_nb >= v_max THEN
        RAISE EXCEPTION 'L''équipe % est complète (% membres maximum)', v_eq.id_equipe, v_max;
    END IF;

    INSERT INTO equipe_membre (id_equipe, id_user) VALUES (v_eq.id_equipe, p_id_user);
    UPDATE equipe_invitation SET statut = 'acceptee', repondu_le = now()
    WHERE id_invitation = p_id_invitation;
END;
$$ LANGUAGE plpgsql;

-- 7.5 Annuler une invitation en attente (par le chef)
CREATE FUNCTION annuler_invitation(p_id_chef INT, p_id_invitation INT) RETURNS void AS $$
DECLARE
    v_id_equipe INT;
    v_eq        equipe%ROWTYPE;
    v_inv       equipe_invitation%ROWTYPE;
BEGIN
    SELECT id_equipe INTO v_id_equipe FROM equipe_invitation WHERE id_invitation = p_id_invitation;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invitation % introuvable', p_id_invitation;
    END IF;

    SELECT * INTO v_eq FROM equipe WHERE id_equipe = v_id_equipe FOR UPDATE;
    IF v_eq.id_chef <> p_id_chef THEN
        RAISE EXCEPTION 'Seul le chef peut annuler une invitation de son équipe';
    END IF;

    SELECT * INTO v_inv FROM equipe_invitation WHERE id_invitation = p_id_invitation FOR UPDATE;
    IF v_inv.statut <> 'en_attente' THEN
        RAISE EXCEPTION 'Invitation % déjà traitée (statut : %)', p_id_invitation, v_inv.statut;
    END IF;

    UPDATE equipe_invitation SET statut = 'annulee', repondu_le = now()
    WHERE id_invitation = p_id_invitation;
END;
$$ LANGUAGE plpgsql;

-- 7.6 Quitter une équipe (membre). Le chef ne peut pas quitter : il dissout.
CREATE FUNCTION quitter_equipe(p_id_user INT, p_id_equipe INT) RETURNS void AS $$
DECLARE
    v_eq equipe%ROWTYPE;
BEGIN
    SELECT * INTO v_eq FROM equipe WHERE id_equipe = p_id_equipe FOR UPDATE;
    IF NOT FOUND OR v_eq.dissoute_le IS NOT NULL THEN
        RAISE EXCEPTION 'Équipe % introuvable ou dissoute', p_id_equipe;
    END IF;
    IF v_eq.id_chef = p_id_user THEN
        RAISE EXCEPTION 'Le chef ne peut pas quitter son équipe : dissous-la à la place';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM equipe_membre WHERE id_equipe = p_id_equipe AND id_user = p_id_user) THEN
        RAISE EXCEPTION 'Tu ne fais pas partie de l''équipe %', p_id_equipe;
    END IF;
    IF equipe_engagee(p_id_equipe) THEN
        RAISE EXCEPTION 'L''équipe % joue dans un tournoi ouvert : tu ne peux pas la quitter maintenant', p_id_equipe;
    END IF;

    DELETE FROM equipe_membre WHERE id_equipe = p_id_equipe AND id_user = p_id_user;
END;
$$ LANGUAGE plpgsql;

-- 7.7 Retirer un membre (par le chef)
CREATE FUNCTION retirer_membre(p_id_chef INT, p_id_equipe INT, p_id_membre INT) RETURNS void AS $$
DECLARE
    v_eq equipe%ROWTYPE;
BEGIN
    SELECT * INTO v_eq FROM equipe WHERE id_equipe = p_id_equipe FOR UPDATE;
    IF NOT FOUND OR v_eq.dissoute_le IS NOT NULL THEN
        RAISE EXCEPTION 'Équipe % introuvable ou dissoute', p_id_equipe;
    END IF;
    IF v_eq.id_chef <> p_id_chef THEN
        RAISE EXCEPTION 'Seul le chef peut retirer un membre';
    END IF;
    IF p_id_membre = p_id_chef THEN
        RAISE EXCEPTION 'Le chef ne peut pas se retirer : dissous l''équipe à la place';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM equipe_membre WHERE id_equipe = p_id_equipe AND id_user = p_id_membre) THEN
        RAISE EXCEPTION 'Le joueur % ne fait pas partie de l''équipe %', p_id_membre, p_id_equipe;
    END IF;
    IF equipe_engagee(p_id_equipe) THEN
        RAISE EXCEPTION 'L''équipe % joue dans un tournoi ouvert : composition non modifiable', p_id_equipe;
    END IF;

    DELETE FROM equipe_membre WHERE id_equipe = p_id_equipe AND id_user = p_id_membre;
END;
$$ LANGUAGE plpgsql;

-- 7.8 Dissoudre une équipe (par le chef) : suppression logique
CREATE FUNCTION dissoudre_equipe(p_id_chef INT, p_id_equipe INT) RETURNS void AS $$
DECLARE
    v_eq equipe%ROWTYPE;
BEGIN
    SELECT * INTO v_eq FROM equipe WHERE id_equipe = p_id_equipe FOR UPDATE;
    IF NOT FOUND OR v_eq.dissoute_le IS NOT NULL THEN
        RAISE EXCEPTION 'Équipe % introuvable ou déjà dissoute', p_id_equipe;
    END IF;
    IF v_eq.id_chef <> p_id_chef THEN
        RAISE EXCEPTION 'Seul le chef peut dissoudre l''équipe %', p_id_equipe;
    END IF;
    IF equipe_engagee(p_id_equipe) THEN
        RAISE EXCEPTION 'L''équipe % joue dans un tournoi ouvert : dissolution impossible', p_id_equipe;
    END IF;

    UPDATE equipe_invitation SET statut = 'annulee', repondu_le = now()
    WHERE id_equipe = p_id_equipe AND statut = 'en_attente';

    DELETE FROM equipe_membre WHERE id_equipe = p_id_equipe;
    UPDATE equipe SET dissoute_le = now() WHERE id_equipe = p_id_equipe;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 8. FONCTIONS MÉTIER : TOURNOIS
-- ---------------------------------------------------------------------

-- 8.1 Inscription SOLO avec le compte FF principal
--     (remplace l'ancienne version à 3 paramètres)
DROP FUNCTION IF EXISTS inscrire_tournoi(INT, INT, VARCHAR);

CREATE FUNCTION inscrire_tournoi(p_id_user INT, p_id_tournoi INT) RETURNS void AS $$
DECLARE
    v_tournoi tournoi%ROWTYPE;
    v_compte  INT;
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_user AND statut = 'actif' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_user;
    END IF;

    SELECT * INTO v_tournoi FROM tournoi WHERE id_tournoi = p_id_tournoi FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;
    IF v_tournoi.statut <> 'ouvert' THEN
        RAISE EXCEPTION 'Tournoi % non ouvert aux inscriptions (statut : %)', p_id_tournoi, v_tournoi.statut;
    END IF;
    IF v_tournoi.mode <> 'solo' THEN
        RAISE EXCEPTION 'Le tournoi % est en mode % : inscris une équipe', p_id_tournoi, v_tournoi.mode;
    END IF;
    IF v_tournoi.id_createur = p_id_user THEN
        RAISE EXCEPTION 'Le créateur du tournoi ne peut pas y participer';
    END IF;

    SELECT id_compteff INTO v_compte FROM compte_ff
    WHERE id_user = p_id_user AND est_principal;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aucun compte Free Fire principal : ajoute-en un dans ton profil avant de t''inscrire';
    END IF;

    IF EXISTS (SELECT 1 FROM participe WHERE id_tournoi = p_id_tournoi AND id_user = p_id_user) THEN
        RAISE EXCEPTION 'Tu es déjà inscrit au tournoi %', p_id_tournoi;
    END IF;

    INSERT INTO participe (id_user, id_tournoi, id_compteff)
    VALUES (p_id_user, p_id_tournoi, v_compte);          -- échoue si le tournoi est complet

    IF v_tournoi.frais_participation > 0 THEN
        INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
        VALUES (p_id_user, 'participation', -v_tournoi.frais_participation, p_id_tournoi);
    END IF;
END;
$$ LANGUAGE plpgsql;

-- 8.2 Inscription d'une ÉQUIPE (par son chef) : tous les membres sont inscrits
--     avec leur compte FF principal ; le CHEF paie frais x nombre de joueurs.
--     Retourne le nombre de joueurs inscrits.
CREATE FUNCTION inscrire_equipe_tournoi(p_id_chef INT, p_id_tournoi INT, p_id_equipe INT)
RETURNS INT AS $$
DECLARE
    v_tournoi tournoi%ROWTYPE;
    v_eq      equipe%ROWTYPE;
    v_mode    mode_tournoi%ROWTYPE;
    v_n       INT;
    v_cout    NUMERIC;
    m         RECORD;
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_chef AND statut = 'actif' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_chef;
    END IF;

    SELECT * INTO v_tournoi FROM tournoi WHERE id_tournoi = p_id_tournoi FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;
    IF v_tournoi.statut <> 'ouvert' THEN
        RAISE EXCEPTION 'Tournoi % non ouvert aux inscriptions (statut : %)', p_id_tournoi, v_tournoi.statut;
    END IF;

    SELECT * INTO v_eq FROM equipe WHERE id_equipe = p_id_equipe FOR UPDATE;
    IF NOT FOUND OR v_eq.dissoute_le IS NOT NULL THEN
        RAISE EXCEPTION 'Équipe % introuvable ou dissoute', p_id_equipe;
    END IF;
    IF v_eq.id_chef <> p_id_chef THEN
        RAISE EXCEPTION 'Seul le chef peut inscrire l''équipe % à un tournoi', p_id_equipe;
    END IF;
    IF v_eq.mode <> v_tournoi.mode THEN
        RAISE EXCEPTION 'L''équipe % est en mode % mais le tournoi % est en mode %',
            p_id_equipe, v_eq.mode, p_id_tournoi, v_tournoi.mode;
    END IF;
    IF EXISTS (SELECT 1 FROM participe WHERE id_tournoi = p_id_tournoi AND id_equipe = p_id_equipe) THEN
        RAISE EXCEPTION 'L''équipe % est déjà inscrite au tournoi %', p_id_equipe, p_id_tournoi;
    END IF;

    SELECT * INTO v_mode FROM mode_tournoi WHERE code = v_eq.mode;
    SELECT COUNT(*) INTO v_n FROM equipe_membre WHERE id_equipe = p_id_equipe;
    IF v_n < v_mode.taille_min OR v_n > v_mode.taille_max THEN
        RAISE EXCEPTION 'Une équipe % doit avoir entre % et % joueurs pour s''inscrire (actuellement : %)',
            v_mode.code, v_mode.taille_min, v_mode.taille_max, v_n;
    END IF;

    FOR m IN
        SELECT em.id_user, u.username, u.statut, c.id_compteff
        FROM equipe_membre em
        JOIN utilisateur u ON u.id_user = em.id_user
        LEFT JOIN compte_ff c ON c.id_user = em.id_user AND c.est_principal
        WHERE em.id_equipe = p_id_equipe
        ORDER BY em.created_at
    LOOP
        IF m.statut <> 'actif' THEN
            RAISE EXCEPTION 'Le joueur "%" n''est pas actif', m.username;
        END IF;
        IF m.id_compteff IS NULL THEN
            RAISE EXCEPTION 'Le joueur "%" n''a pas de compte Free Fire principal', m.username;
        END IF;
        IF m.id_user = v_tournoi.id_createur THEN
            RAISE EXCEPTION 'Le créateur du tournoi ne peut pas y participer ("%")', m.username;
        END IF;
        IF EXISTS (SELECT 1 FROM participe WHERE id_tournoi = p_id_tournoi AND id_user = m.id_user) THEN
            RAISE EXCEPTION 'Le joueur "%" est déjà inscrit à ce tournoi', m.username;
        END IF;

        -- le trigger participe_max refuse si le tournoi devient complet
        -- (max_participants = nombre de JOUEURS, équipes comprises)
        INSERT INTO participe (id_user, id_tournoi, id_compteff, id_equipe)
        VALUES (m.id_user, p_id_tournoi, m.id_compteff, p_id_equipe);
    END LOOP;

    v_cout := v_tournoi.frais_participation * v_n;
    IF v_cout > 0 THEN
        INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
        VALUES (p_id_chef, 'participation', -v_cout, p_id_tournoi);
    END IF;

    RETURN v_n;
END;
$$ LANGUAGE plpgsql;

-- 8.3 Attribuer une place à une ÉQUIPE (admin) : elle va au chef
CREATE FUNCTION attribuer_place_equipe(p_id_tournoi INT, p_id_equipe INT, p_id_place INT)
RETURNS void AS $$
DECLARE
    v_chef INT;
BEGIN
    SELECT e.id_chef INTO v_chef
    FROM equipe e
    JOIN participe p ON p.id_user = e.id_chef
                    AND p.id_tournoi = p_id_tournoi
                    AND p.id_equipe = e.id_equipe
    WHERE e.id_equipe = p_id_equipe;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'L''équipe % ne participe pas au tournoi %', p_id_equipe, p_id_tournoi;
    END IF;

    PERFORM attribuer_place(p_id_tournoi, v_chef, p_id_place);
END;
$$ LANGUAGE plpgsql;

-- 8.4 Annulation : on rembourse EXACTEMENT ce qui a été payé
--     (le chef paie pour toute son équipe, donc on s'appuie sur les lignes
--      'participation' du ledger). Le remboursement reste de type 'gain'.
CREATE OR REPLACE FUNCTION annuler_tournoi(p_id_tournoi INT) RETURNS void AS $$
DECLARE
    v_tournoi tournoi%ROWTYPE;
BEGIN
    SELECT * INTO v_tournoi FROM tournoi WHERE id_tournoi = p_id_tournoi FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;
    IF v_tournoi.statut <> 'ouvert' THEN
        RAISE EXCEPTION 'Tournoi % déjà terminé ou annulé', p_id_tournoi;
    END IF;

    INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
    SELECT id_user, 'gain', -montant_aurea, id_tournoi
    FROM livre_compte
    WHERE id_tournoi = p_id_tournoi AND type = 'participation';

    UPDATE tournoi SET statut = 'annule' WHERE id_tournoi = p_id_tournoi;
END;
$$ LANGUAGE plpgsql;

-- 8.5 Création d'un tournoi AVEC mode : surcharge à 6 paramètres qui APPELLE
--     ta fonction creer_tournoi actuelle (5 paramètres : frais de création,
--     quotas d'abonnement…) puis fixe le mode, dans la même transaction.
CREATE FUNCTION creer_tournoi(p_id_createur INT, p_id_type INT, p_date_debut TIMESTAMPTZ,
                              p_frais_participation NUMERIC, p_max_participants INT,
                              p_mode VARCHAR)
RETURNS INT AS $$
DECLARE
    v_id INT;
BEGIN
    v_id := creer_tournoi(p_id_createur, p_id_type, p_date_debut,
                          p_frais_participation, p_max_participants);

    UPDATE tournoi SET mode = p_mode WHERE id_tournoi = v_id;   -- la clé étrangère refuse un mode inconnu
    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- NON MODIFIÉES (compatibles) :
--   terminer_tournoi : cagnotte = nb de JOUEURS x frais ; la place est au
--                      chef, donc le gain va au chef.
--   attribuer_place  : le trigger participe_place_chef refuse un non-chef.
--   creer_tournoi (5 paramètres), triggers de frais / max / créateur.
-- ---------------------------------------------------------------------

COMMIT;

-- =====================================================================
--  SCÉNARIO DE TEST (à lancer à la main, puis ROLLBACK)
--  Utilise des ids réels : u1 = créateur du tournoi, u2 = chef, u3 = invité.
--
--  BEGIN;
--    INSERT INTO compte_ff (id_user, identifiant_ff) VALUES (<u2>,'111'), (<u3>,'222');
--    SELECT creer_equipe(<u2>, 'Les Lions', 'duo');                  -- -> id équipe
--    SELECT inviter_equipe(<u2>, <id_equipe>, '<username de u3>');   -- -> id invitation
--    SELECT repondre_invitation(<u3>, <id_invitation>, true);
--    SELECT creer_tournoi(<u1>, 2, now() + interval '1 day', 2, 10, 'duo');
--    SELECT inscrire_equipe_tournoi(<u2>, <id_tournoi>, <id_equipe>);  -- -> 2
--    SELECT attribuer_place(<id_tournoi>, <u3>, 1);   -- doit ECHOUER (pas le chef)
--    SELECT attribuer_place_equipe(<id_tournoi>, <id_equipe>, 1);     -- OK
--    SELECT quitter_equipe(<u3>, <id_equipe>);        -- doit ECHOUER (équipe engagée)
--  ROLLBACK;
-- =====================================================================
