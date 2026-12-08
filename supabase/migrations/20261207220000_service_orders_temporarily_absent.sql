-- Saída temporária: veículo com OS aberta, porém fora do pátio (outro estabelecimento / cliente usando até a peça).
ALTER TABLE service_orders
  ADD COLUMN IF NOT EXISTS temporarily_absent BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN service_orders.temporarily_absent IS
  'true = veículo ausente do pátio (Saída Temporária); permanece com a etapa atual e some do quadro principal até Retorno.';

CREATE INDEX IF NOT EXISTS service_orders_temporarily_absent_idx
  ON service_orders (workshop_id, temporarily_absent)
  WHERE temporarily_absent = true AND status IS DISTINCT FROM 'CANCELLED';
