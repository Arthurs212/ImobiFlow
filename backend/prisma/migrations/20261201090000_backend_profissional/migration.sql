-- Additive migration: existing records remain valid through nullable/defaulted fields.
ALTER TABLE `imobiliarias` ADD COLUMN `slug` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `imobiliarias_slug_key` ON `imobiliarias`(`slug`);

ALTER TABLE `imoveis`
  ADD COLUMN `cidadeId` INTEGER NULL,
  ADD COLUMN `bairroId` INTEGER NULL,
  ADD COLUMN `quartos` INTEGER NULL,
  ADD COLUMN `suites` INTEGER NULL,
  ADD COLUMN `banheiros` INTEGER NULL,
  ADD COLUMN `vagasGaragem` INTEGER NULL,
  ADD COLUMN `areaConstruida` DECIMAL(10,2) NULL,
  ADD COLUMN `areaTerreno` DECIMAL(10,2) NULL,
  ADD COLUMN `mobiliado` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `piscina` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `varanda` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `elevador` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `permiteAnimais` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `numero` VARCHAR(191) NULL,
  ADD COLUMN `complemento` VARCHAR(191) NULL,
  ADD COLUMN `cep` VARCHAR(191) NULL,
  ADD COLUMN `cidadeNome` VARCHAR(191) NULL,
  ADD COLUMN `bairroNome` VARCHAR(191) NULL,
  ADD COLUMN `estado` VARCHAR(2) NULL,
  ADD COLUMN `publicarPortalProprio` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `publicarPortalGeral` BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE `cidades` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `nome` VARCHAR(191) NOT NULL,
  `estado` VARCHAR(2) NOT NULL,
  UNIQUE INDEX `cidades_nome_estado_key` (`nome`, `estado`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `bairros` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `cidadeId` INTEGER NOT NULL,
  `nome` VARCHAR(191) NOT NULL,
  UNIQUE INDEX `bairros_cidadeId_nome_key` (`cidadeId`, `nome`),
  INDEX `bairros_cidadeId_idx` (`cidadeId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE INDEX `imoveis_cidadeId_bairroId_idx` ON `imoveis`(`cidadeId`, `bairroId`);
CREATE INDEX `imoveis_publicarPortalProprio_status_deletedAt_idx` ON `imoveis`(`publicarPortalProprio`, `status`, `deletedAt`);
CREATE INDEX `imoveis_publicarPortalGeral_status_deletedAt_idx` ON `imoveis`(`publicarPortalGeral`, `status`, `deletedAt`);
ALTER TABLE `imoveis` ADD CONSTRAINT `imoveis_cidadeId_fkey` FOREIGN KEY (`cidadeId`) REFERENCES `cidades`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `imoveis` ADD CONSTRAINT `imoveis_bairroId_fkey` FOREIGN KEY (`bairroId`) REFERENCES `bairros`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE `cliente_contas` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `imobiliariaId` INTEGER NOT NULL,
  `clienteId` INTEGER NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `senha` VARCHAR(191) NOT NULL,
  `emailVerificadoEm` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `cliente_contas_imobiliariaId_clienteId_key` (`imobiliariaId`, `clienteId`),
  UNIQUE INDEX `cliente_contas_imobiliariaId_email_key` (`imobiliariaId`, `email`),
  INDEX `cliente_contas_clienteId_idx` (`clienteId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `cliente_contas_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `cliente_contas_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `clientes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `parcelas` ADD COLUMN `observacoes` TEXT NULL;
CREATE UNIQUE INDEX `parcelas_contratoId_numero_key` ON `parcelas`(`contratoId`, `numero`);
CREATE TABLE `pagamentos` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `parcelaId` INTEGER NOT NULL,
  `valor` DECIMAL(12,2) NOT NULL,
  `dataPagamento` DATETIME(3) NOT NULL,
  `forma` ENUM('PIX','BOLETO','TRANSFERENCIA','DINHEIRO','CARTAO','OUTRO') NOT NULL,
  `status` ENUM('CONFIRMADO','ESTORNADO') NOT NULL DEFAULT 'CONFIRMADO',
  `comprovante` VARCHAR(191) NULL,
  `observacoes` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `pagamentos_parcelaId_status_idx` (`parcelaId`, `status`),
  PRIMARY KEY (`id`),
  CONSTRAINT `pagamentos_parcelaId_fkey` FOREIGN KEY (`parcelaId`) REFERENCES `parcelas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
