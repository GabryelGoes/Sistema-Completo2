-- Permite cadastrar serviços da oficina sem duração (labor_hours).
ALTER TABLE workshop_services
  ALTER COLUMN labor_hours DROP NOT NULL;
