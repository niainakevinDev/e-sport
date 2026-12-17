-- =====================================================================
--  MIGRATION V3 : annonces de tournoi + notifications
--
--  - Le créateur du tournoi (ou un admin) envoie une annonce :
--    message, heure du match, room Free Fire (id + mot de passe).
--  - Chaque participant reçoit une notification dans sa boîte.
--  - Le room n'est révélé qu'à partir de "visible_le" (côté base !).
--  - Quand le tournoi est TERMINÉ ou ANNULÉ, les annonces et leurs
--    notifications sont supprimées automatiquement.
--
--  AVANT DE LANCER :
--    1) pg_dump -U postgres tournois > sauvegarde.sql
--    2) psql -U postgres -d tournois -f migration_v3_notifications_annonces.sql
--
--  Cette migration ne dépend PAS de la v2 (équipes) : elle utilise seulement
--  utilisateur, tournoi et participe. Elle peut être lancée avant ou après.
-- =====================================================================

SET client_encoding TO 'UTF8';

BEGIN;

-- ---------------------------------------------------------------------
-- 1. ANNONCES (source de vérité : ce que le créateur a envoyé)
-- ---------------------------------------------------------------------
CREATE TABLE annonce_tournoi (
    id_annonce   INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_tournoi   INT NOT NULL REFERENCES tournoi(id_tournoi),
    id_auteur    INT NOT NULL REFERENCES utilisateur(id_user),
    message      VARCHAR(500) NOT NULL CHECK (length(btrim(message)) > 0),
    heure_match  TIMESTAMPTZ,                    -- optionnel
    room_id      VARCHAR(30),                    -- optionnel : id du room Free Fire
    room_mdp     VARCHAR(30),                    -- optionnel : SENSIBLE
    visible_le   TIMESTAMPTZ,                    -- room visible à partir de cette date (NULL = tout de suite)
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (room_mdp IS NULL OR room_id IS NOT NULL),
    CHECK (visible_le IS NULL OR room_id IS NOT NULL)
);

CREATE INDEX idx_annonce_tournoi ON annonce_tournoi (id_tournoi, created_at DESC);

-- ---------------------------------------------------------------------
-- 2. NOTIFICATIONS (une ligne PAR destinataire : sa boîte de réception)
--    Générique : on s'en servira aussi pour les dépôts, retraits, gains…
-- ---------------------------------------------------------------------
CREATE TABLE notification (
    id_notification  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_user          INT NOT NULL REFERENCES utilisateur(id_user),
    type             VARCHAR(30) NOT NULL,          -- 'annonce_tournoi' pour l'instant
    titre            VARCHAR(100) NOT NULL,
    id_tournoi       INT REFERENCES tournoi(id_tournoi),
    id_annonce       INT REFERENCES annonce_tournoi(id_annonce),
    lu_le            TIMESTAMPTZ,                   -- NULL = non lue
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pagination "plus récentes d'abord" (keyset sur id_notification)
CREATE INDEX idx_notification_user ON notification (id_user, id_notification DESC);

-- Compteur de non lues (la pastille de la cloche)
CREATE INDEX idx_notification_non_lues ON notification (id_user) WHERE lu_le IS NULL;

CREATE INDEX idx_notification_annonce ON notification (id_annonce) WHERE id_annonce IS NOT NULL;

-- ---------------------------------------------------------------------
-- 3. ENVOYER UNE ANNONCE
--    Retourne l'id de l'annonce. Tout se fait dans une transaction :
--    annonce + une notification par joueur inscrit (équipes comprises :
--    participe contient une ligne par joueur).
-- ---------------------------------------------------------------------
CREATE FUNCTION envoyer_annonce(p_id_auteur INT, p_id_tournoi INT, p_message VARCHAR,
                                p_heure_match TIMESTAMPTZ, p_room_id VARCHAR,
                                p_room_mdp VARCHAR, p_visible_le TIMESTAMPTZ)
RETURNS INT AS $$
DECLARE
    v_role    VARCHAR;
    v_t       tournoi%ROWTYPE;
    v_message VARCHAR := btrim(p_message);
    v_room    VARCHAR := NULLIF(btrim(p_room_id), '');
    v_mdp     VARCHAR := NULLIF(btrim(p_room_mdp), '');
    v_recent  INT;
    v_id      INT;
BEGIN
    SELECT role INTO v_role FROM utilisateur WHERE id_user = p_id_auteur AND statut = 'actif';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_auteur;
    END IF;

    -- verrou sur le tournoi : sérialise avec terminer/annuler et avec l'anti-spam
    SELECT * INTO v_t FROM tournoi WHERE id_tournoi = p_id_tournoi FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;
    IF v_t.statut <> 'ouvert' THEN
        RAISE EXCEPTION 'Le tournoi % n''est plus ouvert : annonce impossible (statut : %)',
            p_id_tournoi, v_t.statut;
    END IF;
    IF v_role <> 'admin' AND v_t.id_createur <> p_id_auteur THEN
        RAISE EXCEPTION 'Seul le créateur du tournoi (ou un admin) peut envoyer une annonce';
    END IF;

    IF v_message IS NULL OR v_message = '' OR length(v_message) > 500 THEN
        RAISE EXCEPTION 'Le message doit contenir entre 1 et 500 caractères';
    END IF;
    IF p_heure_match IS NOT NULL AND p_heure_match <= now() THEN
        RAISE EXCEPTION 'L''heure du match doit être dans le futur';
    END IF;
    IF v_mdp IS NOT NULL AND v_room IS NULL THEN
        RAISE EXCEPTION 'Un mot de passe de room nécessite un identifiant de room';
    END IF;
    IF p_visible_le IS NOT NULL AND v_room IS NULL THEN
        RAISE EXCEPTION 'visible_le n''a de sens que si un room est indiqué';
    END IF;
    IF p_visible_le IS NOT NULL AND p_heure_match IS NOT NULL AND p_visible_le > p_heure_match THEN
        RAISE EXCEPTION 'Le room doit être visible AVANT l''heure du match';
    END IF;

    -- anti-spam : 10 annonces par heure et par tournoi
    SELECT COUNT(*) INTO v_recent FROM annonce_tournoi
    WHERE id_tournoi = p_id_tournoi AND created_at > now() - interval '1 hour';
    IF v_recent >= 10 THEN
        RAISE EXCEPTION 'Limite atteinte : 10 annonces par heure et par tournoi';
    END IF;

    INSERT INTO annonce_tournoi
        (id_tournoi, id_auteur, message, heure_match, room_id, room_mdp, visible_le)
    VALUES
        (p_id_tournoi, p_id_auteur, v_message, p_heure_match, v_room, v_mdp, p_visible_le)
    RETURNING id_annonce INTO v_id;

    -- Une notification par joueur inscrit. Le titre reprend le message
    -- (non sensible) ; le room, lui, n'est JAMAIS copié dans la notification.
    INSERT INTO notification (id_user, type, titre, id_tournoi, id_annonce)
    SELECT id_user, 'annonce_tournoi', left(v_message, 100), p_id_tournoi, v_id
    FROM participe
    WHERE id_tournoi = p_id_tournoi;

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 4. LIRE LES ANNONCES D'UN TOURNOI
--    - réservé aux participants, au créateur et aux admins
--    - le room (id + mot de passe) n'est renvoyé qu'à partir de visible_le
--      pour les participants ; le créateur et les admins le voient toujours
--    La règle est appliquée ICI, pas dans le front : avant l'heure, le
--    mot de passe ne sort pas de la base.
-- ---------------------------------------------------------------------
CREATE FUNCTION lire_annonces_tournoi(p_id_user INT, p_id_tournoi INT)
RETURNS TABLE (
    r_id_annonce   INT,
    r_id_auteur    INT,
    r_auteur       VARCHAR,
    r_message      VARCHAR,
    r_heure_match  TIMESTAMPTZ,
    r_a_room       BOOLEAN,       -- un room existe pour cette annonce
    r_room_visible BOOLEAN,       -- le room est-il révélé à ce lecteur ?
    r_visible_le   TIMESTAMPTZ,
    r_room_id      VARCHAR,       -- NULL tant que non visible
    r_room_mdp     VARCHAR,       -- NULL tant que non visible
    r_created_at   TIMESTAMPTZ
) AS $$
DECLARE
    v_role      VARCHAR;
    v_t         tournoi%ROWTYPE;
    v_voit_tout BOOLEAN;
BEGIN
    SELECT role INTO v_role FROM utilisateur WHERE id_user = p_id_user AND statut = 'actif';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_user;
    END IF;

    SELECT * INTO v_t FROM tournoi WHERE id_tournoi = p_id_tournoi;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;

    v_voit_tout := (v_role = 'admin' OR v_t.id_createur = p_id_user);

    IF NOT v_voit_tout
       AND NOT EXISTS (SELECT 1 FROM participe
                       WHERE id_tournoi = p_id_tournoi AND id_user = p_id_user) THEN
        RAISE EXCEPTION 'Les annonces sont réservées aux participants du tournoi';
    END IF;

    RETURN QUERY
    SELECT a.id_annonce,
           a.id_auteur,
           u.username,
           a.message,
           a.heure_match,
           (a.room_id IS NOT NULL),
           (a.room_id IS NOT NULL
              AND (v_voit_tout OR a.visible_le IS NULL OR a.visible_le <= now())),
           a.visible_le,
           CASE WHEN v_voit_tout OR a.visible_le IS NULL OR a.visible_le <= now()
                THEN a.room_id END,
           CASE WHEN v_voit_tout OR a.visible_le IS NULL OR a.visible_le <= now()
                THEN a.room_mdp END,
           a.created_at
    FROM annonce_tournoi a
    JOIN utilisateur u ON u.id_user = a.id_auteur
    WHERE a.id_tournoi = p_id_tournoi
    ORDER BY a.created_at DESC, a.id_annonce DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- ---------------------------------------------------------------------
-- 5. NETTOYAGE AUTOMATIQUE
--    Dès qu'un tournoi passe de 'ouvert' à 'termine' ou 'annule', on supprime
--    ses annonces et les notifications liées (le room ne doit pas traîner).
--    Un TRIGGER est utilisé : terminer_tournoi / annuler_tournoi ne sont pas
--    modifiées, et le nettoyage se fait dans la MÊME transaction.
--    Seules les notifications d'ANNONCES sont supprimées (pas celles d'autres
--    types qu'on ajoutera plus tard, ex. "tu as gagné").
-- ---------------------------------------------------------------------
CREATE FUNCTION trg_tournoi_nettoyer_annonces() RETURNS trigger AS $$
BEGIN
    DELETE FROM notification
    WHERE id_annonce IN (SELECT id_annonce FROM annonce_tournoi
                         WHERE id_tournoi = NEW.id_tournoi);

    DELETE FROM annonce_tournoi WHERE id_tournoi = NEW.id_tournoi;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tournoi_nettoyer_annonces
    AFTER UPDATE OF statut ON tournoi
    FOR EACH ROW
    WHEN (OLD.statut = 'ouvert' AND NEW.statut IN ('termine', 'annule'))
    EXECUTE FUNCTION trg_tournoi_nettoyer_annonces();

COMMIT;

-- =====================================================================
--  SCÉNARIO DE TEST (à lancer à la main, puis ROLLBACK)
--  u1 = créateur du tournoi, u2 = participant. Tournoi ouvert avec u2 inscrit.
--
--  BEGIN;
--    SELECT envoyer_annonce(<u1>, <id_tournoi>, 'Match à 20h, soyez prêts',
--        now() + interval '2 hours', 'ROOM123', 'mdp42',
--        now() + interval '1 hour 45 minutes');
--    SELECT * FROM notification WHERE id_user = <u2>;            -- 1 ligne
--    SELECT * FROM lire_annonces_tournoi(<u2>, <id_tournoi>);    -- room NULL (pas encore visible)
--    SELECT * FROM lire_annonces_tournoi(<u1>, <id_tournoi>);    -- room visible (créateur)
--    SELECT envoyer_annonce(<u2>, <id_tournoi>, 'test', NULL, NULL, NULL, NULL); -- ECHEC (pas créateur)
--    SELECT annuler_tournoi(<id_tournoi>);
--    SELECT COUNT(*) FROM annonce_tournoi WHERE id_tournoi = <id_tournoi>;       -- 0
--    SELECT COUNT(*) FROM notification   WHERE id_tournoi = <id_tournoi>;        -- 0
--  ROLLBACK;
-- =====================================================================
