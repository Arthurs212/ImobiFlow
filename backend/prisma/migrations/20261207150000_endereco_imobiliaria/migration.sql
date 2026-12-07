-- Endereço do escritório da imobiliária (preenchido pelo CEP). Todas as colunas são opcionais.
ALTER TABLE `imobiliarias`
  ADD COLUMN `cep` VARCHAR(8) NULL,
  ADD COLUMN `endereco` VARCHAR(191) NULL,
  ADD COLUMN `numero` VARCHAR(191) NULL,
  ADD COLUMN `complemento` VARCHAR(191) NULL,
  ADD COLUMN `bairro` VARCHAR(191) NULL,
  ADD COLUMN `cidade` VARCHAR(191) NULL,
  ADD COLUMN `estado` VARCHAR(2) NULL;
