const { z } = require('zod');

const soDigitos = (v) => (typeof v === 'string' ? v.replace(/\D/g, '') : v);

const id = z.coerce.number().int().positive();
const dataISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato AAAA-MM-DD');
const dataHora = z.string().datetime({ offset: true, message: 'Use data e hora ISO 8601 com fuso, ex.: 2026-12-01T08:00:00-03:00' });

const telefone = z.preprocess(soDigitos, z.string().regex(/^\d{10,13}$/, 'Informe o WhatsApp com DDD'));
const cep = z.preprocess(soDigitos, z.string().regex(/^\d{8}$/, 'CEP deve ter 8 dígitos'));

const endereco = z.object({
  cep: cep.optional(),
  logradouro: z.string().trim().min(3).max(160),
  numero: z.string().trim().min(1).max(10),
  complemento: z.string().trim().max(80).optional(),
  bairro: z.string().trim().min(2).max(80),
  cidade: z.string().trim().max(80).default('São Paulo'),
  uf: z.string().trim().length(2).toUpperCase().default('SP'),
  zona_norte: z.boolean().default(true),
  referencia: z.string().trim().max(160).optional(),
});

module.exports = { z, id, dataISO, dataHora, telefone, endereco };
