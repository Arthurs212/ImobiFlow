-- CreateTable
CREATE TABLE `imobiliarias` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(191) NOT NULL,
    `cnpj` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `senha` VARCHAR(191) NOT NULL,
    `telefone` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `imobiliarias_cnpj_key`(`cnpj`),
    UNIQUE INDEX `imobiliarias_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `proprietarios` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `nome` VARCHAR(191) NOT NULL,
    `cpfCnpj` VARCHAR(191) NOT NULL,
    `telefone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `proprietarios_imobiliariaId_idx`(`imobiliariaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clientes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `nome` VARCHAR(191) NOT NULL,
    `cpf` VARCHAR(191) NOT NULL,
    `telefone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `clientes_imobiliariaId_idx`(`imobiliariaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `imoveis` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `proprietarioId` INTEGER NOT NULL,
    `titulo` VARCHAR(191) NOT NULL,
    `descricao` TEXT NOT NULL,
    `tipo` VARCHAR(191) NOT NULL,
    `finalidade` ENUM('ALUGUEL', 'VENDA', 'AMBOS') NOT NULL,
    `valorVenda` DECIMAL(12, 2) NULL,
    `valorAluguel` DECIMAL(12, 2) NULL,
    `endereco` TEXT NOT NULL,
    `status` ENUM('DISPONIVEL', 'RESERVADO', 'ALUGADO', 'VENDIDO') NOT NULL DEFAULT 'DISPONIVEL',
    `fotos` JSON NULL,
    `documentos` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `imoveis_imobiliariaId_idx`(`imobiliariaId`),
    INDEX `imoveis_proprietarioId_idx`(`proprietarioId`),
    INDEX `imoveis_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contratos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imobiliariaId` INTEGER NOT NULL,
    `clienteId` INTEGER NOT NULL,
    `imovelId` INTEGER NOT NULL,
    `tipo` ENUM('ALUGUEL', 'VENDA') NOT NULL,
    `dataInicio` DATETIME(3) NOT NULL,
    `dataFim` DATETIME(3) NULL,
    `valorTotal` DECIMAL(12, 2) NOT NULL,
    `quantidadeParcelas` INTEGER NOT NULL,
    `diaVencimento` INTEGER NOT NULL,
    `pdfContrato` VARCHAR(191) NULL,
    `status` ENUM('ATIVO', 'FINALIZADO', 'CANCELADO') NOT NULL DEFAULT 'ATIVO',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `contratos_imobiliariaId_idx`(`imobiliariaId`),
    INDEX `contratos_clienteId_idx`(`clienteId`),
    INDEX `contratos_imovelId_idx`(`imovelId`),
    INDEX `contratos_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `parcelas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contratoId` INTEGER NOT NULL,
    `numero` INTEGER NOT NULL,
    `valor` DECIMAL(12, 2) NOT NULL,
    `vencimento` DATETIME(3) NOT NULL,
    `dataPagamento` DATETIME(3) NULL,
    `status` ENUM('PENDENTE', 'PAGO', 'ATRASADO') NOT NULL DEFAULT 'PENDENTE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `parcelas_contratoId_idx`(`contratoId`),
    INDEX `parcelas_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `proprietarios` ADD CONSTRAINT `proprietarios_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clientes` ADD CONSTRAINT `clientes_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `imoveis` ADD CONSTRAINT `imoveis_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `imoveis` ADD CONSTRAINT `imoveis_proprietarioId_fkey` FOREIGN KEY (`proprietarioId`) REFERENCES `proprietarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contratos` ADD CONSTRAINT `contratos_imobiliariaId_fkey` FOREIGN KEY (`imobiliariaId`) REFERENCES `imobiliarias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contratos` ADD CONSTRAINT `contratos_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `clientes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contratos` ADD CONSTRAINT `contratos_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `imoveis`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `parcelas` ADD CONSTRAINT `parcelas_contratoId_fkey` FOREIGN KEY (`contratoId`) REFERENCES `contratos`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
