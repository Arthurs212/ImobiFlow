-- Módulo de agendamentos de visitas. Só cria tabelas novas: nenhuma tabela existente é alterada
-- (as chaves estrangeiras apontam para imobiliarias, imoveis, clientes e cliente_contas).
-- CreateTable
CREATE TABLE `configuracoes_agenda` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `fusoHorario` VARCHAR(64) NOT NULL DEFAULT 'America/Sao_Paulo',
    `duracaoVisitaMinutos` INTEGER NOT NULL DEFAULT 60,
    `intervaloMinutos` INTEGER NOT NULL DEFAULT 0,
    `antecedenciaMinimaMinutos` INTEGER NOT NULL DEFAULT 120,
    `limiteDiasFuturos` INTEGER NOT NULL DEFAULT 30,
    `confirmacaoAutomatica` BOOLEAN NOT NULL DEFAULT false,
    `agendamentoPublicoAtivo` BOOLEAN NOT NULL DEFAULT false,
    `escopoConflito` ENUM('IMOBILIARIA', 'IMOVEL') NOT NULL DEFAULT 'IMOBILIARIA',
    `lembretesMinutos` JSON NULL,
    `notificarVisitanteEmail` BOOLEAN NOT NULL DEFAULT true,
    `notificarImobiliariaEmail` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `configuracoes_agenda_imobiliariaId_key`(`imobiliariaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `horarios_atendimento` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `responsavelId` INTEGER NULL,
    `diaSemana` INTEGER NOT NULL,
    `inicioMinutos` INTEGER NOT NULL,
    `fimMinutos` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `horarios_atendimento_imobiliariaId_diaSemana_idx`(`imobiliariaId`, `diaSemana`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bloqueios_agenda` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `imovelId` INTEGER NULL,
    `responsavelId` INTEGER NULL,
    `tipo` ENUM('ALMOCO', 'REUNIAO', 'COMPROMISSO', 'FERIADO', 'AUSENCIA', 'OUTRO') NOT NULL DEFAULT 'OUTRO',
    `motivo` VARCHAR(191) NULL,
    `descricao` TEXT NULL,
    `dataInicio` DATETIME(3) NOT NULL,
    `dataFim` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `bloqueios_agenda_imobiliariaId_dataInicio_idx`(`imobiliariaId`, `dataInicio`),
    INDEX `bloqueios_agenda_imovelId_idx`(`imovelId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agendamentos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `imovelId` INTEGER NOT NULL,
    `clienteId` INTEGER NULL,
    `clienteContaId` INTEGER NULL,
    `responsavelId` INTEGER NULL,
    `nomeVisitante` VARCHAR(191) NOT NULL,
    `telefoneVisitante` VARCHAR(20) NULL,
    `emailVisitante` VARCHAR(191) NULL,
    `dataInicio` DATETIME(3) NOT NULL,
    `dataFim` DATETIME(3) NOT NULL,
    `status` ENUM('SOLICITADA', 'PENDENTE', 'CONFIRMADA', 'REAGENDAMENTO_SOLICITADO', 'REAGENDADA', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELAMENTO_SOLICITADO', 'CANCELADA', 'NAO_COMPARECEU') NOT NULL,
    `statusAnterior` ENUM('SOLICITADA', 'PENDENTE', 'CONFIRMADA', 'REAGENDAMENTO_SOLICITADO', 'REAGENDADA', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELAMENTO_SOLICITADO', 'CANCELADA', 'NAO_COMPARECEU') NULL,
    `origem` ENUM('PORTAL', 'AREA_CLIENTE', 'PAINEL') NOT NULL,
    `observacoes` TEXT NULL,
    `observacoesInternas` TEXT NULL,
    `solicitacaoInicio` DATETIME(3) NULL,
    `solicitacaoFim` DATETIME(3) NULL,
    `solicitacaoMotivo` TEXT NULL,
    `motivoCancelamento` TEXT NULL,
    `resultado` ENUM('GOSTOU', 'SEM_INTERESSE', 'DESEJA_PROPOSTA', 'NOVA_VISITA', 'OUTRO') NULL,
    `resultadoObservacoes` TEXT NULL,
    `codigoAcessoHash` CHAR(64) NULL,
    `confirmadoEm` DATETIME(3) NULL,
    `canceladoEm` DATETIME(3) NULL,
    `concluidoEm` DATETIME(3) NULL,
    `googleEventId` VARCHAR(64) NOT NULL,
    `googleCalendarId` VARCHAR(191) NULL,
    `sincronizacaoStatus` ENUM('NAO_APLICAVEL', 'PENDENTE', 'SINCRONIZADO', 'ERRO') NOT NULL DEFAULT 'NAO_APLICAVEL',
    `sincronizacaoErro` TEXT NULL,
    `sincronizadoEm` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `agendamentos_codigoAcessoHash_key`(`codigoAcessoHash`),
    INDEX `agendamentos_imobiliariaId_dataInicio_idx`(`imobiliariaId`, `dataInicio`),
    INDEX `agendamentos_imobiliariaId_status_idx`(`imobiliariaId`, `status`),
    INDEX `agendamentos_imovelId_dataInicio_idx`(`imovelId`, `dataInicio`),
    INDEX `agendamentos_responsavelId_dataInicio_idx`(`responsavelId`, `dataInicio`),
    INDEX `agendamentos_clienteId_idx`(`clienteId`),
    INDEX `agendamentos_clienteContaId_idx`(`clienteContaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agendamentos_historico` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `agendamentoId` INTEGER NOT NULL,
    `imobiliariaId` INTEGER NOT NULL,
    `acao` ENUM('CRIADO', 'CONFIRMADO', 'REAGENDADO', 'REAGENDAMENTO_SOLICITADO', 'REAGENDAMENTO_RECUSADO', 'CANCELAMENTO_SOLICITADO', 'CANCELAMENTO_RECUSADO', 'CANCELADO', 'STATUS_ALTERADO', 'RESPONSAVEL_ALTERADO', 'RESULTADO_REGISTRADO', 'DADOS_ALTERADOS') NOT NULL,
    `statusAnterior` ENUM('SOLICITADA', 'PENDENTE', 'CONFIRMADA', 'REAGENDAMENTO_SOLICITADO', 'REAGENDADA', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELAMENTO_SOLICITADO', 'CANCELADA', 'NAO_COMPARECEU') NULL,
    `statusNovo` ENUM('SOLICITADA', 'PENDENTE', 'CONFIRMADA', 'REAGENDAMENTO_SOLICITADO', 'REAGENDADA', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELAMENTO_SOLICITADO', 'CANCELADA', 'NAO_COMPARECEU') NULL,
    `dataInicioAnterior` DATETIME(3) NULL,
    `dataFimAnterior` DATETIME(3) NULL,
    `dataInicioNova` DATETIME(3) NULL,
    `dataFimNova` DATETIME(3) NULL,
    `ator` ENUM('IMOBILIARIA', 'CLIENTE', 'VISITANTE', 'SISTEMA') NOT NULL,
    `atorId` INTEGER NULL,
    `motivo` TEXT NULL,
    `detalhes` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `agendamentos_historico_agendamentoId_createdAt_idx`(`agendamentoId`, `createdAt`),
    INDEX `agendamentos_historico_imobiliariaId_idx`(`imobiliariaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `integracoes_google` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `chave` VARCHAR(64) NOT NULL,
    `responsavelId` INTEGER NULL,
    `googleEmail` VARCHAR(191) NULL,
    `calendarId` VARCHAR(191) NULL,
    `refreshTokenCripto` TEXT NULL,
    `accessTokenCripto` TEXT NULL,
    `accessTokenExpiraEm` DATETIME(3) NULL,
    `escopos` TEXT NULL,
    `status` ENUM('ATIVA', 'ERRO', 'REVOGADA', 'DESCONECTADA') NOT NULL DEFAULT 'ATIVA',
    `ultimoErro` TEXT NULL,
    `ultimaSincronizacaoEm` DATETIME(3) NULL,
    `conectadoEm` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `integracoes_google_imobiliariaId_chave_key`(`imobiliariaId`, `chave`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notificacoes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `agendamentoId` INTEGER NULL,
    `tipo` ENUM('SOLICITACAO_RECEBIDA', 'VISITA_CONFIRMADA', 'REAGENDAMENTO_SOLICITADO', 'REAGENDAMENTO_REALIZADO', 'REAGENDAMENTO_RECUSADO', 'CANCELAMENTO_SOLICITADO', 'CANCELAMENTO_RECUSADO', 'VISITA_CANCELADA', 'LEMBRETE', 'INTEGRACAO_GOOGLE_ERRO') NOT NULL,
    `canal` ENUM('INTERNA', 'EMAIL', 'WHATSAPP') NOT NULL,
    `destinatario` VARCHAR(191) NULL,
    `titulo` VARCHAR(191) NOT NULL,
    `mensagem` TEXT NOT NULL,
    `status` ENUM('PENDENTE', 'ENVIADA', 'IGNORADA', 'FALHOU') NOT NULL DEFAULT 'PENDENTE',
    `chaveDeduplicacao` VARCHAR(191) NULL,
    `lidaEm` DATETIME(3) NULL,
    `enviadaEm` DATETIME(3) NULL,
    `erro` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `notificacoes_chaveDeduplicacao_key`(`chaveDeduplicacao`),
    INDEX `notificacoes_imobiliariaId_canal_lidaEm_idx`(`imobiliariaId`, `canal`, `lidaEm`),
    INDEX `notificacoes_agendamentoId_idx`(`agendamentoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tarefas_segundo_plano` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NULL,
    `tipo` ENUM('GOOGLE_SYNC', 'ENVIAR_NOTIFICACAO') NOT NULL,
    `referenciaId` INTEGER NOT NULL,
    `status` ENUM('PENDENTE', 'PROCESSANDO', 'CONCLUIDA', 'FALHOU') NOT NULL DEFAULT 'PENDENTE',
    `tentativas` INTEGER NOT NULL DEFAULT 0,
    `maxTentativas` INTEGER NOT NULL DEFAULT 8,
    `proximaTentativaEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `bloqueadoAte` DATETIME(3) NULL,
    `ultimoErro` TEXT NULL,
    `concluidoEm` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `tarefas_segundo_plano_status_proximaTentativaEm_idx`(`status`, `proximaTentativaEm`),
    INDEX `tarefas_segundo_plano_tipo_referenciaId_status_idx`(`tipo`, `referenciaId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `configuracoes_agenda` ADD CONSTRAINT `configuracoes_agenda_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `horarios_atendimento` ADD CONSTRAINT `horarios_atendimento_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bloqueios_agenda` ADD CONSTRAINT `bloqueios_agenda_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bloqueios_agenda` ADD CONSTRAINT `bloqueios_agenda_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `imoveis`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos` ADD CONSTRAINT `agendamentos_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos` ADD CONSTRAINT `agendamentos_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `imoveis`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos` ADD CONSTRAINT `agendamentos_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `clientes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos` ADD CONSTRAINT `agendamentos_clienteContaId_fkey` FOREIGN KEY (`clienteContaId`) REFERENCES `cliente_contas`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos_historico` ADD CONSTRAINT `agendamentos_historico_agendamentoId_fkey` FOREIGN KEY (`agendamentoId`) REFERENCES `agendamentos`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos_historico` ADD CONSTRAINT `agendamentos_historico_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `integracoes_google` ADD CONSTRAINT `integracoes_google_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notificacoes` ADD CONSTRAINT `notificacoes_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notificacoes` ADD CONSTRAINT `notificacoes_agendamentoId_fkey` FOREIGN KEY (`agendamentoId`) REFERENCES `agendamentos`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tarefas_segundo_plano` ADD CONSTRAINT `tarefas_segundo_plano_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

