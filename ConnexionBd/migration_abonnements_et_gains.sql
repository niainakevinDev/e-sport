BEGIN;

-- =====================================================================
-- 1. NOUVELLES TABLES : ABONNEMENTS & QUOTAS
-- =====================================================================

CREATE TABLE plan_abonnement (
    id_plan         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(30)   NOT NULL UNIQUE,
    libelle         VARCHAR(100)  NOT NULL,
    duree_jours     INT           NOT NULL DEFAULT 30 CHECK (duree_jours > 0),
    prix_aurea      NUMERIC(14,2) NOT NULL CHECK (prix_aurea >= 0),
    est_actif       BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE TABLE quota_creation (
    id_quota        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_plan         INT         NOT NULL REFERENCES plan_abonnement(id_plan) ON DELETE CASCADE,
    id_type         INT         NOT NULL REFERENCES type_tournoi(id_type) ON DELETE CASCADE,
    nbre_creation   INT         NOT NULL CHECK (nbre_creation >= 0),
    periode         VARCHAR(15) NOT NULL CHECK (periode IN ('jour', 'semaine', 'mois')),
    UNIQUE (id_plan, id_type) -- un seul quota par type de tournoi pour un plan donné
);

CREATE TABLE abonnement (
    id_abonnement   INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_user         INT           NOT NULL REFERENCES utilisateur(id_user),
    id_plan         INT           NOT NULL REFERENCES plan_abonnement(id_plan),
    date_debut      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    date_fin        TIMESTAMPTZ   NOT NULL,
    prix_paye       NUMERIC(14,2) NOT NULL CHECK (prix_paye >= 0),
    statut          VARCHAR(20)   NOT NULL DEFAULT 'actif'
                    CHECK (statut IN ('actif', 'expire', 'annule')),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (date_fin > date_debut)
);

CREATE INDEX idx_abonnement_user_actif ON abonnement (id_user, date_fin) WHERE statut = 'actif';

-- =====================================================================
-- 2. MISE À JOUR DES TABLES EXISTANTES (livre_compte, tournoi, place)
-- =====================================================================

-- 2.1 Autoriser le type 'abonnement' et la colonne id_abonnement dans livre_compte
ALTER TABLE livre_compte
    ADD COLUMN id_abonnement INT REFERENCES abonnement(id_abonnement);

ALTER TABLE livre_compte
    DROP CONSTRAINT livre_compte_type_check;

ALTER TABLE livre_compte
    ADD CONSTRAINT livre_compte_type_check
    CHECK (type IN ('depot', 'retrait', 'remboursement_retrait',
                    'frais_creation', 'participation', 'gain', 'abonnement'));

CREATE INDEX idx_livre_abonnement ON livre_compte (id_abonnement) WHERE id_abonnement IS NOT NULL;

-- 2.2 Ajouter les colonnes comptables du créateur et de la plateforme dans tournoi
ALTER TABLE tournoi
    ADD COLUMN gain_createur         NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (gain_createur >= 0),
    ADD COLUMN commission_plateforme NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (commission_plateforme >= 0);

-- 2.3 Mettre à jour les pourcentages du podium (sur la base de calcul de 90 %)
UPDATE place SET pourcentage_gain = 40 WHERE libelle = '1ère place';
UPDATE place SET pourcentage_gain = 20 WHERE libelle = '2e place';
UPDATE place SET pourcentage_gain = 10 WHERE libelle = '3e place';

-- =====================================================================
-- 3. TRIGGER : EMPÊCHER LE CRÉATEUR DE PARTICIPER À SON PROPRE TOURNOI
-- =====================================================================

CREATE OR REPLACE FUNCTION trg_bloquer_createur_participe() RETURNS trigger AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM tournoi
        WHERE id_tournoi = NEW.id_tournoi
          AND id_createur = NEW.id_user
    ) THEN
        RAISE EXCEPTION 'Le créateur du tournoi % ne peut pas participer ni figurer dans les résultats.', NEW.id_tournoi;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS bloquer_createur_participe ON participe;
CREATE TRIGGER bloquer_createur_participe
    BEFORE INSERT OR UPDATE ON participe
    FOR EACH ROW EXECUTE FUNCTION trg_bloquer_createur_participe();

-- =====================================================================
-- 4. FONCTIONS MÉTIER : SOUSCRIPTION & QUOTAS
-- =====================================================================

-- Souscrire à un plan d'abonnement (débit immédiat en Aurea + durée 30 jours)
CREATE OR REPLACE FUNCTION souscrire_abonnement(p_id_user INT, p_id_plan INT)
RETURNS INT AS $$
DECLARE
    v_plan          plan_abonnement%ROWTYPE;
    v_date_debut    TIMESTAMPTZ := now();
    v_id_abonnement INT;
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_user AND statut = 'actif' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_user;
    END IF;

    SELECT * INTO v_plan FROM plan_abonnement WHERE id_plan = p_id_plan AND est_actif = TRUE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Plan d''abonnement % introuvable ou inactif', p_id_plan;
    END IF;

    -- Si un abonnement est encore actif, on prolonge à partir de sa date_fin
    SELECT GREATEST(now(), COALESCE(MAX(date_fin), now())) INTO v_date_debut
    FROM abonnement
    WHERE id_user = p_id_user AND statut = 'actif' AND date_fin > now();

    INSERT INTO abonnement (id_user, id_plan, date_debut, date_fin, prix_paye)
    VALUES (p_id_user, p_id_plan, v_date_debut, v_date_debut + (v_plan.duree_jours || ' days')::INTERVAL, v_plan.prix_aurea)
    RETURNING id_abonnement INTO v_id_abonnement;

    IF v_plan.prix_aurea > 0 THEN
        INSERT INTO livre_compte (id_user, type, montant_aurea, id_abonnement)
        VALUES (p_id_user, 'abonnement', -v_plan.prix_aurea, v_id_abonnement);
    END IF;

    RETURN v_id_abonnement;
END;
$$ LANGUAGE plpgsql;

-- =====================================================================
-- 5. MISE À JOUR DES FONCTIONS TOURNOIS (QUOTAS + NOUVEAU CALCUL DE GAINS)
-- =====================================================================

-- Créer un tournoi en vérifiant l'abonnement actif et le quota de création
CREATE OR REPLACE FUNCTION creer_tournoi(p_id_createur INT, p_id_type INT, p_date_debut TIMESTAMPTZ,
                                         p_frais_participation NUMERIC, p_max_participants INT)
RETURNS INT AS $$
DECLARE
    v_frais_creation NUMERIC;
    v_id_plan        INT;
    v_quota          quota_creation%ROWTYPE;
    v_intervalle     INTERVAL;
    v_deja_crees     INT;
    v_id             INT;
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_createur AND statut = 'actif' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_createur;
    END IF;

    SELECT frais_creation INTO v_frais_creation FROM type_tournoi WHERE id_type = p_id_type;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Type de tournoi % introuvable', p_id_type;
    END IF;

    -- 1. Vérifier que le créateur a un abonnement valide en cours
    SELECT id_plan INTO v_id_plan
    FROM abonnement
    WHERE id_user = p_id_createur
      AND statut = 'actif'
      AND date_debut <= now()
      AND date_fin > now()
    ORDER BY date_fin DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Abonnement actif requis pour créer un tournoi';
    END IF;

    -- 2. Vérifier le quota pour ce type de tournoi
    SELECT * INTO v_quota
    FROM quota_creation
    WHERE id_plan = v_id_plan AND id_type = p_id_type;

    IF NOT FOUND OR v_quota.nbre_creation = 0 THEN
        RAISE EXCEPTION 'Votre abonnement ne permet pas de créer ce type de tournoi';
    END IF;

    v_intervalle := CASE v_quota.periode
        WHEN 'jour'    THEN INTERVAL '1 day'
        WHEN 'semaine' THEN INTERVAL '7 days'
        WHEN 'mois'    THEN INTERVAL '30 days'
    END;

    SELECT COUNT(*) INTO v_deja_crees
    FROM tournoi
    WHERE id_createur = p_id_createur
      AND id_type = p_id_type
      AND statut <> 'annule'
      AND created_at >= now() - v_intervalle;

    IF v_deja_crees >= v_quota.nbre_creation THEN
        RAISE EXCEPTION 'Quota atteint (%/% tournois par %)',
            v_deja_crees, v_quota.nbre_creation, v_quota.periode;
    END IF;

    -- 3. Création du tournoi et débit des frais éventuels
    INSERT INTO tournoi (id_type, id_createur, date_debut, frais_participation, max_participants)
    VALUES (p_id_type, p_id_createur, p_date_debut, p_frais_participation, p_max_participants)
    RETURNING id_tournoi INTO v_id;

    IF v_frais_creation > 0 THEN
        INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
        VALUES (p_id_createur, 'frais_creation', -v_frais_creation, v_id);
    END IF;

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- Terminer le tournoi avec la formule :
-- Total collecté -> 10% Commission -> 90% Base de calcul (30% Créateur, 40% 1er, 20% 2e, 10% 3e)
CREATE OR REPLACE FUNCTION terminer_tournoi(p_id_tournoi INT) RETURNS void AS $$
DECLARE
    v_tournoi       tournoi%ROWTYPE;
    v_total_collecte NUMERIC;
    v_commission    NUMERIC;
    v_base_calcul   NUMERIC;
    v_gain_createur NUMERIC;
    v_gain_joueur   NUMERIC;
    r               RECORD;
BEGIN
    SELECT * INTO v_tournoi FROM tournoi WHERE id_tournoi = p_id_tournoi FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;
    IF v_tournoi.statut <> 'ouvert' THEN
        RAISE EXCEPTION 'Tournoi % déjà terminé ou annulé', p_id_tournoi;
    END IF;

    -- Vérifier que les 3 places du podium sont bien attribuées (si tournoi payant)
    IF (SELECT COUNT(*) FROM participe WHERE id_tournoi = p_id_tournoi AND id_place IS NOT NULL) < 3 THEN
        RAISE EXCEPTION 'Les 3 gagnants doivent être désignés avant de terminer le tournoi %', p_id_tournoi;
    END IF;

    -- 1. Calculs financiers
    SELECT COUNT(*) * v_tournoi.frais_participation INTO v_total_collecte
    FROM participe WHERE id_tournoi = p_id_tournoi;

    v_commission    := ROUND(v_total_collecte * 0.10, 2);
    v_base_calcul   := v_total_collecte - v_commission;
v_gain_createur := ROUND(v_base_calcul * 0.30, 2);
-- 2. Distribution aux 3 gagnants (40%, 20%, 10% de la base)
FOR r IN
SELECT pa.id_user, pl.pourcentage_gain
FROM participe pa
JOIN place pl ON pl.id_place = pa.id_place
WHERE pa.id_tournoi = p_id_tournoi
LOOP
v_gain_joueur := ROUND(v_base_calcul * r.pourcentage_gain / 100, 2);
UPDATE participe
SET gain_aurea = v_gain_joueur
WHERE id_tournoi = p_id_tournoi AND id_user = r.id_user;
IF v_gain_joueur > 0 THEN
INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
VALUES (r.id_user, 'gain', v_gain_joueur, p_id_tournoi);
END IF;
END LOOP;
-- 3. Crédit de la part du créateur (30% de la base)
IF v_gain_createur > 0 THEN
INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
VALUES (v_tournoi.id_createur, 'gain', v_gain_createur, p_id_tournoi);
END IF;
-- 4. Clôture du tournoi
UPDATE tournoi
SET statut = 'termine',
gain_createur = v_gain_createur,
commission_plateforme = v_commission
WHERE id_tournoi = p_id_tournoi;
END;
$$ LANGUAGE plpgsql;
COMMIT;