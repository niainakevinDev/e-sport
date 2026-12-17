function amount(value) {
    return value == null ? null : Number(value);
}

export function userDto(user) {
    return {
        id: user.getIdUser(),
        username: user.getUsername(),
        email: user.getEmail(),
        role: user.getRole(),
        status: user.getStatut(),
        createdAt: user.getCreatedAt(),
        balanceAurea: amount(user.getSolde())
    };
}

export function tournamentDto(tournament) {
    return {
        id: tournament.getIdTournoi(),
        typeId: tournament.getIdType(),
        creatorId: tournament.getIdCreateur(),
        startAt: tournament.getDateDebut(),
        entryFeeAurea: amount(tournament.getFraisParticipation()),
        maxParticipants: tournament.getMaxParticipants(),
        mode: tournament.getMode(),
        status: tournament.getStatut(),
        createdAt: tournament.getCreatedAt(),
        creatorGainAurea: amount(tournament.getGainCreateur()),
        platformCommissionAurea: amount(tournament.getCommissionPlateforme())
    };
}

export function participantDto(participant) {
    return {
        userId: participant.getIdUser(),
        tournamentId: participant.getIdTournoi(),
        gameAccountId: participant.getIdJeuFf(),
        teamId: participant.getIdEquipe(),
        placeId: participant.getIdPlace(),
        prizeAurea: amount(participant.getGainAurea()),
        createdAt: participant.getCreatedAt()
    };
}

export function ffAccountDto(a) {
    return {
        id: a.id_compteff,
        gameId: a.identifiant_ff,
        nickname: a.pseudo,
        primary: a.est_principal,
        createdAt: a.created_at
    };
}

export function teamDto(team, members = null, pendingInvitations = null) {
    return {
        id: team.id_equipe,
        name: team.nom,
        mode: team.mode,
        chiefId: team.id_chef,
        createdAt: team.created_at,
        ...(members && { members: members.map((m) => ({
            userId: m.id_user,
            username: m.username,
            primaryGameId: m.principal_ff,
            joinedAt: m.joined_at
        })) }),
        ...(pendingInvitations && { pendingInvitations: pendingInvitations.map((i) => ({
            id: i.id_invitation,
            userId: i.id_invite,
            username: i.username,
            createdAt: i.created_at
        })) })
    };
}

export function invitationDto(i) {
    return {
        id: i.id_invitation,
        teamId: i.id_equipe,
        teamName: i.nom,
        mode: i.mode,
        chiefUsername: i.chef_username,
        createdAt: i.created_at
    };
}

export function announcementDto(a) {
    return {
        id: a.r_id_annonce,
        authorId: a.r_id_auteur,
        authorUsername: a.r_auteur,
        message: a.r_message,
        matchAt: a.r_heure_match,
        hasRoom: a.r_a_room,
        roomVisible: a.r_room_visible,
        visibleAt: a.r_visible_le,
        roomId: a.r_room_id,
        roomPassword: a.r_room_mdp,
        createdAt: a.r_created_at
    };
}

export function notificationDto(n) {
    return {
        id: String(n.id_notification),
        type: n.type,
        title: n.titre,
        tournamentId: n.id_tournoi,
        announcementId: n.id_annonce,
        read: n.lu_le != null,
        readAt: n.lu_le,
        createdAt: n.created_at
    };
}

export function winnerDto(winner) {
    return {
        userId: winner.getIdUser(),
        tournamentId: winner.getIdTournois(),
        placeId: winner.getIdPlace(),
        prizeAurea: amount(winner.getGainAurea())
    };
}

export function depositDto(deposit) {
    return {
        id: deposit.getIdDepot(),
        reference: deposit.reference,
        amountAriary: amount(deposit.montant_ar),
        exchangeRateAriaryPerAurea: amount(deposit.taux_ar_par_aurea),
        aureaQuantity: amount(deposit.qt_aurea),
        userId: deposit.id_user,
        validatorId: deposit.id_valideur,
        platformAccountId: deposit.id_compte_plateforme,
        status: deposit.statut,
        createdAt: deposit.created_at,
        validatedAt: deposit.validated_at
    };
}

export function withdrawalDto(withdrawal) {
    return {
        id: withdrawal.getIdRetrait(),
        userId: withdrawal.id_user,
        amountAurea: amount(withdrawal.montant_aurea),
        exchangeRateAriaryPerAurea: amount(withdrawal.taux_ar_par_aurea),
        amountAriary: amount(withdrawal.montant_ar),
        recipientPhone: withdrawal.telephone_destinataire,
        recipientOperator: withdrawal.operateur_destinataire,
        platformAccountId: withdrawal.id_compte_plateforme,
        paymentReference: withdrawal.reference_paiement,
        validatorId: withdrawal.id_valideur,
        status: withdrawal.statut,
        createdAt: withdrawal.created_at,
        processedAt: withdrawal.processed_at
    };
}

export function platformAccountDto(account) {
    return {
        id: account.getIdCompte(),
        telephone: account.getTelephone(),
        holderName: account.getNomTitulaire(),
        operator: account.getOperateur(),
        active: account.getEstActif()
    };
}

export function tournamentTypeDto(type) {
    return {
        id: type.getIdType(),
        label: type.getLibelle(),
        creationFeeAurea: amount(type.getFraisCreation()),
        minEntryFeeAurea: amount(type.getFraisPartMin()),
        maxEntryFeeAurea: amount(type.getFraisPartMax())
    };
}

export function placeDto(place) {
    return {
        id: place.getIdPlace(),
        label: place.getLibelle(),
        prizePercentage: amount(place.getPourcentageGain())
    };
}

export function ledgerEntryDto(entry) {
    return {
        id: entry.getIdOperation(),
        userId: entry.getIdUser(),
        type: entry.getType(),
        amountAurea: amount(entry.getMontantAurea()),
        depositId: entry.getIdDepot(),
        withdrawalId: entry.getIdRetrait(),
        tournamentId: entry.getIdTournoi(),
        subscriptionId: entry.getIdAbonnement(),
        createdAt: entry.getCreatedAt()
    };
}

export function subscriptionPlanDto(plan, quotas = []) {
    return {
        id: plan.getIdPlan(),
        code: plan.getCode(),
        label: plan.getLibelle(),
        durationDays: plan.getDureeJours(),
        priceAurea: amount(plan.getPrixAurea()),
        active: plan.getEstActif(),
        quotas: quotas.map(quotaDto)
    };
}

export function quotaDto(quota) {
    return {
        id: quota.id_quota,
        planId: quota.id_plan,
        tournamentTypeId: quota.id_type,
        tournamentType: quota.type_tournoi,
        creations: quota.nbre_creation,
        period: quota.periode
    };
}

export function subscriptionDto(subscription) {
    return {
        id: subscription.getIdAbonnement(),
        userId: subscription.getIdUser(),
        planId: subscription.getIdPlan(),
        planCode: subscription.getPlanCode(),
        planLabel: subscription.getPlanLibelle(),
        startsAt: subscription.getDateDebut(),
        expiresAt: subscription.getDateFin(),
        pricePaidAurea: amount(subscription.getPrixPaye()),
        status: subscription.getStatut(),
        createdAt: subscription.getCreatedAt()
    };
}

export function parameterDto(parameter) {
    return {
        key: parameter.getCle(),
        value: amount(parameter.getValeur())
    };
}
