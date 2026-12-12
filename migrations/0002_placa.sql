-- Placa do veículo do motorista (guardada no cadastro e copiada em cada registro)
ALTER TABLE motoristas ADD COLUMN placa TEXT;
ALTER TABLE registros ADD COLUMN placa TEXT;
