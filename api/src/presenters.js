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
        status: tournament.getStatut(),
        createdAt: tournament.getCreatedAt()
    };
}

export function participantDto(participant) {
    return {
        userId: participant.getIdUser(),
        tournamentId: participant.getIdTournoi(),
        gameAccountId: participant.getIdJeuFf(),
        placeId: participant.getIdPlace(),
        prizeAurea: amount(participant.getGainAurea()),
        createdAt: participant.getCreatedAt()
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
        createdAt: entry.getCreatedAt()
    };
}

export function parameterDto(parameter) {
    return {
        key: parameter.getCle(),
        value: amount(parameter.getValeur())
    };
}
