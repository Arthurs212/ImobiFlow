-- Name the bairro index explicitly and enforce that every bairro references a city.
ALTER TABLE `imoveis` DROP FOREIGN KEY `imoveis_bairroId_fkey`;
DROP INDEX `imoveis_bairroId_fkey` ON `imoveis`;
CREATE INDEX `imoveis_bairroId_idx` ON `imoveis`(`bairroId`);
ALTER TABLE `imoveis`
  ADD CONSTRAINT `imoveis_bairroId_fkey` FOREIGN KEY (`bairroId`) REFERENCES `bairros`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `bairros`
  ADD CONSTRAINT `bairros_cidadeId_fkey` FOREIGN KEY (`cidadeId`) REFERENCES `cidades`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
