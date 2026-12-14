-- =====================================================================
--  PLATEFORME DE TOURNOIS : schéma PostgreSQL complet
--  À exécuter sur une base VIDE :
--      createdb tournois
--      psql -d tournois -f schema_tournois.sql
--
--  Règles de conception :
--   1. Le livre de compte (livre_compte) ne contient que des AUREA.
--   2. L'Ariary n'apparaît que dans depot et retrait (conversion).
--   3. Le solde n'est PAS stocké : solde = SUM(livre_compte.montant_aurea).
--   4. Le livre est en ajout seul : jamais d'UPDATE ni de DELETE.
--   5. Toute opération d'argent passe par une fonction (= une transaction).
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. TABLES
-- =====================================================================

-- Paramètres globaux (taux de change, etc.)
CREATE TABLE parametre (
    cle     VARCHAR(50)   PRIMARY KEY,
    valeur  NUMERIC(14,2) NOT NULL CHECK (valeur > 0)
);

CREATE TABLE utilisateur (
    id_user        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username       VARCHAR(50)  NOT NULL UNIQUE,
    email          VARCHAR(255) NOT NULL UNIQUE,
    password_hash  TEXT         NOT NULL,            -- argon2 / bcrypt, JAMAIS le mot de passe
    role           VARCHAR(20)  NOT NULL DEFAULT 'joueur'
                   CHECK (role IN ('joueur', 'admin')),
    statut         VARCHAR(20)  NOT NULL DEFAULT 'actif'
                   CHECK (statut IN ('non_verifie', 'actif', 'suspendu')),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE type_tournoi (
    id_type         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    libelle         VARCHAR(50)   NOT NULL UNIQUE,
    frais_creation  NUMERIC(14,2) NOT NULL CHECK (frais_creation >= 0),
    frais_part_min  NUMERIC(14,2) NOT NULL CHECK (frais_part_min >= 0),
    frais_part_max  NUMERIC(14,2) NOT NULL,
    CHECK (frais_part_max >= frais_part_min)
);

CREATE TABLE tournoi (
    id_tournoi           INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_type              INT NOT NULL REFERENCES type_tournoi(id_type),
    id_createur          INT NOT NULL REFERENCES utilisateur(id_user),
    date_debut           TIMESTAMPTZ   NOT NULL,
    frais_participation  NUMERIC(14,2) NOT NULL CHECK (frais_participation >= 0),
    max_participants     INT           NOT NULL CHECK (max_participants >= 2),
    statut               VARCHAR(20)   NOT NULL DEFAULT 'ouvert'
                         CHECK (statut IN ('ouvert', 'termine', 'annule')),
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE place (
    id_place          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    libelle           VARCHAR(30)  NOT NULL UNIQUE,
    pourcentage_gain  NUMERIC(5,2) NOT NULL CHECK (pourcentage_gain > 0 AND pourcentage_gain <= 100)
);

-- Remplace aussi l'ancienne ternaire "gagner" :
-- id_place + gain_aurea sont remplis à la fin du tournoi.
CREATE TABLE participe (
    id_user      INT NOT NULL REFERENCES utilisateur(id_user),
    id_tournoi   INT NOT NULL REFERENCES tournoi(id_tournoi),
    id_jeu_ff    VARCHAR(50) NOT NULL,
    id_place     INT REFERENCES place(id_place),
    gain_aurea   NUMERIC(14,2) CHECK (gain_aurea >= 0),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id_user, id_tournoi)           -- un joueur ne s'inscrit qu'une fois
);

-- Une seule personne par place dans un tournoi
CREATE UNIQUE INDEX uq_participe_place
    ON participe (id_tournoi, id_place) WHERE id_place IS NOT NULL;

-- Comptes Mobile Money de la plateforme (ancien "Transacteur")
CREATE TABLE compte_plateforme (
    id_compte      INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    telephone      VARCHAR(20) NOT NULL UNIQUE,
    nom_titulaire  VARCHAR(100) NOT NULL,
    operateur      VARCHAR(20) NOT NULL
                   CHECK (operateur IN ('mvola', 'orange_money', 'airtel_money')),
    est_actif      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE depot (
    id_depot              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference             VARCHAR(50)   NOT NULL UNIQUE,   -- référence Mobile Money (anti-doublon)
    montant_ar            NUMERIC(14,2) NOT NULL CHECK (montant_ar > 0),
    taux_ar_par_aurea     NUMERIC(14,2) NOT NULL CHECK (taux_ar_par_aurea > 0),
    qt_aurea              NUMERIC(14,2) NOT NULL CHECK (qt_aurea > 0),
    id_user               INT NOT NULL REFERENCES utilisateur(id_user),
    id_valideur           INT REFERENCES utilisateur(id_user),
    id_compte_plateforme  INT NOT NULL REFERENCES compte_plateforme(id_compte),
    statut                VARCHAR(20) NOT NULL DEFAULT 'en_attente'
                          CHECK (statut IN ('en_attente', 'valide', 'rejete')),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    validated_at          TIMESTAMPTZ,
    -- un dépôt traité doit avoir un valideur et une date
    CHECK (statut = 'en_attente' OR (id_valideur IS NOT NULL AND validated_at IS NOT NULL))
);

CREATE TABLE retrait (
    id_retrait              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_user                 INT NOT NULL REFERENCES utilisateur(id_user),
    montant_aurea           NUMERIC(14,2) NOT NULL CHECK (montant_aurea > 0),
    taux_ar_par_aurea       NUMERIC(14,2) NOT NULL CHECK (taux_ar_par_aurea > 0),
    montant_ar              NUMERIC(14,2) NOT NULL CHECK (montant_ar > 0),
    telephone_destinataire  VARCHAR(20) NOT NULL,           -- numéro DU JOUEUR
    operateur_destinataire  VARCHAR(20) NOT NULL
                            CHECK (operateur_destinataire IN ('mvola', 'orange_money', 'airtel_money')),
    id_compte_plateforme    INT REFERENCES compte_plateforme(id_compte),  -- compte utilisé pour payer
    reference_paiement      VARCHAR(50),
    id_valideur             INT REFERENCES utilisateur(id_user),
    statut                  VARCHAR(20) NOT NULL DEFAULT 'en_attente'
                            CHECK (statut IN ('en_attente', 'effectue', 'rejete')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at            TIMESTAMPTZ,
    CHECK (statut = 'en_attente' OR (id_valideur IS NOT NULL AND processed_at IS NOT NULL)),
    CHECK (statut <> 'effectue' OR id_compte_plateforme IS NOT NULL)
);

-- Le livre de compte : uniquement des AUREA
CREATE TABLE livre_compte (
    id_operation   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_user        INT NOT NULL REFERENCES utilisateur(id_user),
    type           VARCHAR(30) NOT NULL
                   CHECK (type IN ('depot', 'retrait', 'remboursement_retrait',
                                   'frais_creation', 'participation', 'gain')),
    montant_aurea  NUMERIC(14,2) NOT NULL CHECK (montant_aurea <> 0),  -- + reçoit / - paie
    id_depot       INT REFERENCES depot(id_depot),
    id_retrait     INT REFERENCES retrait(id_retrait),
    id_tournoi     INT REFERENCES tournoi(id_tournoi),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================================
-- 2. INDEX (PostgreSQL n'indexe pas automatiquement les clés étrangères)
-- =====================================================================
CREATE INDEX idx_tournoi_type       ON tournoi (id_type);
CREATE INDEX idx_tournoi_createur   ON tournoi (id_createur);
CREATE INDEX idx_tournoi_statut     ON tournoi (statut);
CREATE INDEX idx_participe_tournoi  ON participe (id_tournoi);
CREATE INDEX idx_depot_user_statut  ON depot (id_user, statut);
CREATE INDEX idx_depot_statut       ON depot (statut);
CREATE INDEX idx_retrait_user       ON retrait (id_user, statut);
CREATE INDEX idx_retrait_statut     ON retrait (statut);
CREATE INDEX idx_livre_user         ON livre_compte (id_user);
CREATE INDEX idx_livre_depot        ON livre_compte (id_depot)   WHERE id_depot IS NOT NULL;
CREATE INDEX idx_livre_retrait      ON livre_compte (id_retrait) WHERE id_retrait IS NOT NULL;
CREATE INDEX idx_livre_tournoi      ON livre_compte (id_tournoi) WHERE id_tournoi IS NOT NULL;

-- =====================================================================
-- 3. TRIGGERS (dernière ligne de défense, même si le code applicatif bugue)
-- =====================================================================

-- 3.1 Le livre est en ajout seul
CREATE FUNCTION trg_livre_immuable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'livre_compte est en ajout seul : ni UPDATE ni DELETE (ajoute une ligne inverse pour corriger)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER livre_immuable
    BEFORE UPDATE OR DELETE ON livre_compte
    FOR EACH ROW EXECUTE FUNCTION trg_livre_immuable();

CREATE TRIGGER livre_no_truncate
    BEFORE TRUNCATE ON livre_compte
    FOR EACH STATEMENT EXECUTE FUNCTION trg_livre_immuable();

-- 3.2 Le solde ne peut jamais devenir négatif.
--     On verrouille la ligne de l'utilisateur : deux opérations simultanées
--     du même joueur passent l'une après l'autre (pas de double retrait).
CREATE FUNCTION trg_livre_solde_positif() RETURNS trigger AS $$
DECLARE
    v_solde NUMERIC;
BEGIN
    IF NEW.montant_aurea < 0 THEN
        PERFORM 1 FROM utilisateur WHERE id_user = NEW.id_user FOR UPDATE;

        SELECT COALESCE(SUM(montant_aurea), 0) INTO v_solde
        FROM livre_compte WHERE id_user = NEW.id_user;

        IF v_solde + NEW.montant_aurea < 0 THEN
            RAISE EXCEPTION 'Solde insuffisant (solde : % Aurea, opération : % Aurea)',
                v_solde, NEW.montant_aurea;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER livre_solde_positif
    BEFORE INSERT ON livre_compte
    FOR EACH ROW EXECUTE FUNCTION trg_livre_solde_positif();

-- 3.3 Les frais de participation doivent être dans la fourchette du type de tournoi
CREATE FUNCTION trg_tournoi_frais_ok() RETURNS trigger AS $$
DECLARE
    t type_tournoi%ROWTYPE;
BEGIN
    SELECT * INTO t FROM type_tournoi WHERE id_type = NEW.id_type;
    IF NEW.frais_participation < t.frais_part_min OR NEW.frais_participation > t.frais_part_max THEN
        RAISE EXCEPTION 'Frais de participation % hors fourchette [% ; %] pour le type "%"',
            NEW.frais_participation, t.frais_part_min, t.frais_part_max, t.libelle;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tournoi_frais_ok
    BEFORE INSERT OR UPDATE OF frais_participation, id_type ON tournoi
    FOR EACH ROW EXECUTE FUNCTION trg_tournoi_frais_ok();

-- 3.4 Nombre maximum de participants (la cardinalité 0,50 du MCD)
CREATE FUNCTION trg_participe_max() RETURNS trigger AS $$
DECLARE
    v_max INT;
    v_nb  INT;
BEGIN
    -- verrou sur le tournoi : deux inscriptions simultanées passent une par une
    SELECT max_participants INTO v_max
    FROM tournoi WHERE id_tournoi = NEW.id_tournoi FOR UPDATE;

    SELECT COUNT(*) INTO v_nb FROM participe WHERE id_tournoi = NEW.id_tournoi;

    IF v_nb >= v_max THEN
        RAISE EXCEPTION 'Tournoi % complet (% participants maximum)', NEW.id_tournoi, v_max;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER participe_max
    BEFORE INSERT ON participe
    FOR EACH ROW EXECUTE FUNCTION trg_participe_max();

-- =====================================================================
-- 4. FONCTIONS MÉTIER (chacune s'exécute dans UNE transaction)
-- =====================================================================

-- Taux actuel : combien d'Ariary pour 1 Aurea
CREATE FUNCTION taux_actuel() RETURNS NUMERIC AS $$
    SELECT valeur FROM parametre WHERE cle = 'taux_ar_par_aurea';
$$ LANGUAGE sql STABLE;

-- Solde d'un joueur = somme de son livre
CREATE FUNCTION solde_user(p_id_user INT) RETURNS NUMERIC AS $$
    SELECT COALESCE(SUM(montant_aurea), 0) FROM livre_compte WHERE id_user = p_id_user;
$$ LANGUAGE sql STABLE;

-- Vérifie qu'un utilisateur est un admin actif
CREATE FUNCTION exiger_admin(p_id_user INT) RETURNS void AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM utilisateur
                   WHERE id_user = p_id_user AND role = 'admin' AND statut = 'actif') THEN
        RAISE EXCEPTION 'L''utilisateur % n''est pas un admin actif', p_id_user;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- DÉPÔT
-- ---------------------------------------------------------------------

-- Le joueur déclare son dépôt (statut en_attente, rien ne bouge dans le livre)
CREATE FUNCTION creer_depot(p_id_user INT, p_reference VARCHAR, p_montant_ar NUMERIC, p_id_compte INT)
RETURNS INT AS $$
DECLARE
    v_taux NUMERIC := taux_actuel();
    v_id   INT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM utilisateur WHERE id_user = p_id_user AND statut = 'actif') THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_user;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM compte_plateforme WHERE id_compte = p_id_compte AND est_actif) THEN
        RAISE EXCEPTION 'Compte plateforme % inexistant ou désactivé', p_id_compte;
    END IF;

    INSERT INTO depot (reference, montant_ar, taux_ar_par_aurea, qt_aurea, id_user, id_compte_plateforme)
    VALUES (p_reference, p_montant_ar, v_taux, ROUND(p_montant_ar / v_taux, 2), p_id_user, p_id_compte)
    RETURNING id_depot INTO v_id;

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- L'admin valide : statut + valideur + ligne +Aurea dans le livre
CREATE FUNCTION valider_depot(p_id_depot INT, p_id_valideur INT) RETURNS void AS $$
DECLARE
    v_depot depot%ROWTYPE;
BEGIN
    PERFORM exiger_admin(p_id_valideur);

    SELECT * INTO v_depot FROM depot WHERE id_depot = p_id_depot FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Dépôt % introuvable', p_id_depot;
    END IF;
    IF v_depot.statut <> 'en_attente' THEN
        RAISE EXCEPTION 'Dépôt % déjà traité (statut : %)', p_id_depot, v_depot.statut;
    END IF;

    UPDATE depot
    SET statut = 'valide', id_valideur = p_id_valideur, validated_at = now()
    WHERE id_depot = p_id_depot;

    INSERT INTO livre_compte (id_user, type, montant_aurea, id_depot)
    VALUES (v_depot.id_user, 'depot', v_depot.qt_aurea, p_id_depot);
END;
$$ LANGUAGE plpgsql;

-- L'admin rejette : aucun argent n'est entré, le livre n'est pas touché
CREATE FUNCTION rejeter_depot(p_id_depot INT, p_id_valideur INT) RETURNS void AS $$
BEGIN
    PERFORM exiger_admin(p_id_valideur);

    UPDATE depot
    SET statut = 'rejete', id_valideur = p_id_valideur, validated_at = now()
    WHERE id_depot = p_id_depot AND statut = 'en_attente';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Dépôt % introuvable ou déjà traité', p_id_depot;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- RETRAIT
-- Principe : les Aurea sont DÉBITÉES dès la demande (réservées).
--   - effectué  -> rien d'autre à faire dans le livre
--   - rejeté    -> ligne de remboursement +Aurea
-- Ainsi le joueur ne peut pas dépenser des Aurea déjà demandées en retrait.
-- ---------------------------------------------------------------------

CREATE FUNCTION demander_retrait(p_id_user INT, p_montant_aurea NUMERIC,
                                 p_telephone VARCHAR, p_operateur VARCHAR)
RETURNS INT AS $$
DECLARE
    v_taux NUMERIC := taux_actuel();
    v_id   INT;
BEGIN
    -- verrou sur le joueur : une seule demande à la fois pour lui
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_user AND statut = 'actif' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_user;
    END IF;

    IF solde_user(p_id_user) < p_montant_aurea THEN
        RAISE EXCEPTION 'Solde insuffisant (solde : % Aurea, demandé : % Aurea)',
            solde_user(p_id_user), p_montant_aurea;
    END IF;

    INSERT INTO retrait (id_user, montant_aurea, taux_ar_par_aurea, montant_ar,
                         telephone_destinataire, operateur_destinataire)
    VALUES (p_id_user, p_montant_aurea, v_taux, ROUND(p_montant_aurea * v_taux, 2),
            p_telephone, p_operateur)
    RETURNING id_retrait INTO v_id;

    INSERT INTO livre_compte (id_user, type, montant_aurea, id_retrait)
    VALUES (p_id_user, 'retrait', -p_montant_aurea, v_id);

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- L'admin a envoyé l'argent depuis un compte de la plateforme
CREATE FUNCTION confirmer_retrait(p_id_retrait INT, p_id_valideur INT,
                                  p_id_compte INT, p_reference_paiement VARCHAR)
RETURNS void AS $$
DECLARE
    v_statut VARCHAR;
BEGIN
    PERFORM exiger_admin(p_id_valideur);

    SELECT statut INTO v_statut FROM retrait WHERE id_retrait = p_id_retrait FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Retrait % introuvable', p_id_retrait;
    END IF;
    IF v_statut <> 'en_attente' THEN
        RAISE EXCEPTION 'Retrait % déjà traité (statut : %)', p_id_retrait, v_statut;
    END IF;

    UPDATE retrait
    SET statut = 'effectue', id_valideur = p_id_valideur, id_compte_plateforme = p_id_compte,
        reference_paiement = p_reference_paiement, processed_at = now()
    WHERE id_retrait = p_id_retrait;
END;
$$ LANGUAGE plpgsql;

-- L'admin refuse : on rend les Aurea au joueur
CREATE FUNCTION rejeter_retrait(p_id_retrait INT, p_id_valideur INT) RETURNS void AS $$
DECLARE
    v_retrait retrait%ROWTYPE;
BEGIN
    PERFORM exiger_admin(p_id_valideur);

    SELECT * INTO v_retrait FROM retrait WHERE id_retrait = p_id_retrait FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Retrait % introuvable', p_id_retrait;
    END IF;
    IF v_retrait.statut <> 'en_attente' THEN
        RAISE EXCEPTION 'Retrait % déjà traité (statut : %)', p_id_retrait, v_retrait.statut;
    END IF;

    UPDATE retrait
    SET statut = 'rejete', id_valideur = p_id_valideur, processed_at = now()
    WHERE id_retrait = p_id_retrait;

    INSERT INTO livre_compte (id_user, type, montant_aurea, id_retrait)
    VALUES (v_retrait.id_user, 'remboursement_retrait', v_retrait.montant_aurea, p_id_retrait);
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- TOURNOIS
-- ---------------------------------------------------------------------

-- Créer un tournoi : le créateur paie les frais de création du type
CREATE FUNCTION creer_tournoi(p_id_createur INT, p_id_type INT, p_date_debut TIMESTAMPTZ,
                              p_frais_participation NUMERIC, p_max_participants INT)
RETURNS INT AS $$
DECLARE
    v_frais_creation NUMERIC;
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

-- S'inscrire : le joueur paie les frais de participation
-- (le trigger participe_max vérifie que le tournoi n'est pas complet)
CREATE FUNCTION inscrire_tournoi(p_id_user INT, p_id_tournoi INT, p_id_jeu_ff VARCHAR)
RETURNS void AS $$
DECLARE
    v_tournoi tournoi%ROWTYPE;
BEGIN
    PERFORM 1 FROM utilisateur WHERE id_user = p_id_user AND statut = 'actif' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Utilisateur % inexistant ou non actif', p_id_user;
    END IF;

    SELECT * INTO v_tournoi FROM tournoi WHERE id_tournoi = p_id_tournoi;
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

-- Attribuer une place à un joueur (1er, 2e, 3e...) avant de terminer le tournoi
CREATE FUNCTION attribuer_place(p_id_tournoi INT, p_id_user INT, p_id_place INT) RETURNS void AS $$
BEGIN
    UPDATE participe SET id_place = p_id_place
    WHERE id_tournoi = p_id_tournoi AND id_user = p_id_user;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Le joueur % ne participe pas au tournoi %', p_id_user, p_id_tournoi;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Terminer : cagnotte = nb participants x frais ; chaque place reçoit son % de la cagnotte.
-- (si la somme des % est < 100, le reste est la commission de la plateforme)
CREATE FUNCTION terminer_tournoi(p_id_tournoi INT) RETURNS void AS $$
DECLARE
    v_tournoi tournoi%ROWTYPE;
    v_cagnotte NUMERIC;
    r RECORD;
BEGIN
    SELECT * INTO v_tournoi FROM tournoi WHERE id_tournoi = p_id_tournoi FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;
    IF v_tournoi.statut <> 'ouvert' THEN
        RAISE EXCEPTION 'Tournoi % déjà terminé ou annulé', p_id_tournoi;
    END IF;

    SELECT COUNT(*) * v_tournoi.frais_participation INTO v_cagnotte
    FROM participe WHERE id_tournoi = p_id_tournoi;

    FOR r IN
        SELECT pa.id_user, pl.pourcentage_gain
        FROM participe pa JOIN place pl ON pl.id_place = pa.id_place
        WHERE pa.id_tournoi = p_id_tournoi
    LOOP
        UPDATE participe
        SET gain_aurea = ROUND(v_cagnotte * r.pourcentage_gain / 100, 2)
        WHERE id_tournoi = p_id_tournoi AND id_user = r.id_user;

        IF ROUND(v_cagnotte * r.pourcentage_gain / 100, 2) > 0 THEN
            INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
            VALUES (r.id_user, 'gain', ROUND(v_cagnotte * r.pourcentage_gain / 100, 2), p_id_tournoi);
        END IF;
    END LOOP;

    UPDATE tournoi SET statut = 'termine' WHERE id_tournoi = p_id_tournoi;
END;
$$ LANGUAGE plpgsql;

-- Annuler : on rembourse toutes les participations
CREATE FUNCTION annuler_tournoi(p_id_tournoi INT) RETURNS void AS $$
DECLARE
    v_tournoi tournoi%ROWTYPE;
    r RECORD;
BEGIN
    SELECT * INTO v_tournoi FROM tournoi WHERE id_tournoi = p_id_tournoi FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tournoi % introuvable', p_id_tournoi;
    END IF;
    IF v_tournoi.statut <> 'ouvert' THEN
        RAISE EXCEPTION 'Tournoi % déjà terminé ou annulé', p_id_tournoi;
    END IF;

    IF v_tournoi.frais_participation > 0 THEN
        FOR r IN SELECT id_user FROM participe WHERE id_tournoi = p_id_tournoi LOOP
            INSERT INTO livre_compte (id_user, type, montant_aurea, id_tournoi)
            VALUES (r.id_user, 'gain', v_tournoi.frais_participation, p_id_tournoi);
        END LOOP;
    END IF;

    UPDATE tournoi SET statut = 'annule' WHERE id_tournoi = p_id_tournoi;
END;
$$ LANGUAGE plpgsql;

-- =====================================================================
-- 5. DONNÉES INITIALES
-- =====================================================================
INSERT INTO parametre (cle, valeur) VALUES ('taux_ar_par_aurea', 1000);

INSERT INTO type_tournoi (libelle, frais_creation, frais_part_min, frais_part_max) VALUES
    ('Gratuit',   0,  0,  0.01),
    ('Standard',  1,  1, 10),
    ('Premium',   5, 10, 100);

INSERT INTO place (libelle, pourcentage_gain) VALUES
    ('1ère place', 50),
    ('2e place',   30),
    ('3e place',   20);

-- ⚠ À CHANGER : le hash ci-dessous est un faux. Génère un vrai hash (argon2/bcrypt) côté application.
INSERT INTO utilisateur (username, email, password_hash, role)
VALUES ('admin', 'admin@exemple.mg', 'REMPLACER_PAR_UN_VRAI_HASH', 'admin');

-- ⚠ À CHANGER : tes vrais comptes Mobile Money
INSERT INTO compte_plateforme (telephone, nom_titulaire, operateur) VALUES
    ('0340000001', 'Nom Titulaire 1', 'mvola'),
    ('0320000002', 'Nom Titulaire 2', 'orange_money'),
    ('0330000003', 'Nom Titulaire 3', 'airtel_money');

COMMIT;

-- =====================================================================
-- 6. SCÉNARIO DE TEST (à lancer à la main, après le COMMIT)
-- =====================================================================
/*
INSERT INTO utilisateur (username, email, password_hash) VALUES
    ('rado',  'rado@exemple.mg',  'x'),
    ('faly',  'faly@exemple.mg',  'x'),
    ('tojo',  'tojo@exemple.mg',  'x');

-- Dépôts de 10 000 Ar (= 10 Aurea) pour rado, faly et tojo, validés par l'admin (id 1)
SELECT creer_depot(2, 'MV-0001', 10000, 1);   -- renvoie l'id du dépôt
SELECT creer_depot(3, 'MV-0002', 10000, 1);
SELECT creer_depot(4, 'MV-0003', 10000, 1);
SELECT valider_depot(1, 1);
SELECT valider_depot(2, 1);
SELECT valider_depot(3, 1);
SELECT valider_depot(1, 1);                   -- doit échouer : déjà traité

SELECT solde_user(2);                         -- 10

-- Tournoi Standard, frais 2 Aurea, 3 joueurs max
SELECT creer_tournoi(2, 2, now() + interval '1 day', 2, 3);
SELECT inscrire_tournoi(2, 1, 'FF-RADO');
SELECT inscrire_tournoi(3, 1, 'FF-FALY');
SELECT inscrire_tournoi(4, 1, 'FF-TOJO');
SELECT attribuer_place(1, 3, 1);              -- faly 1ère
SELECT attribuer_place(1, 4, 2);              -- tojo 2e
SELECT terminer_tournoi(1);                   -- cagnotte 6 : faly +3, tojo +1.8

-- Retrait
SELECT demander_retrait(3, 5, '0341234567', 'mvola');   -- renvoie l'id du retrait
SELECT confirmer_retrait(1, 1, 1, 'MV-OUT-001');
SELECT demander_retrait(3, 9999, '0341234567', 'mvola'); -- doit échouer : solde insuffisant

-- Contrôles
SELECT username, solde_user(id_user) AS solde FROM utilisateur;
UPDATE livre_compte SET montant_aurea = 999;             -- doit échouer : livre immuable
*/
