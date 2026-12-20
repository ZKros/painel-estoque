import { z } from 'zod';
import { ORDER_STATUSES } from './types.js';

const money = z.number().int('Use centavos inteiros').min(0, 'Não pode ser negativo');

export const loginSchema = z.object({
  email: z.string().trim().email('E-mail inválido'),
  password: z.string().min(6, 'Mínimo de 6 caracteres'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const productInputSchema = z
  .object({
    sku: z.string().trim().min(2, 'Informe o SKU').max(32),
    name: z.string().trim().min(2, 'Informe o nome').max(120),
    category: z.string().trim().min(2, 'Informe a categoria').max(60),
    price: money,
    cost: money,
    stock: z.number().int().min(0, 'Não pode ser negativo'),
    minStock: z.number().int().min(0, 'Não pode ser negativo'),
    active: z.boolean(),
  })
  .refine((p) => p.price >= p.cost, {
    message: 'O preço de venda não pode ser menor que o custo',
    path: ['price'],
  });
export type ProductInput = z.infer<typeof productInputSchema>;

export const customerInputSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome').max(120),
  email: z.string().trim().email('E-mail inválido'),
  phone: z.string().trim().min(8, 'Telefone inválido').max(20),
  document: z.string().trim().min(11, 'CPF ou CNPJ inválido').max(18),
  city: z.string().trim().min(2, 'Informe a cidade').max(80),
  state: z.string().trim().length(2, 'Use a sigla (ex.: ES)').toUpperCase(),
});
export type CustomerInput = z.infer<typeof customerInputSchema>;

export const orderInputSchema = z.object({
  customerId: z.string().min(1, 'Selecione o cliente'),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, 'Selecione o produto'),
        quantity: z.number().int().min(1, 'Quantidade mínima: 1'),
      }),
    )
    .min(1, 'Adicione pelo menos um item'),
  discount: money,
  notes: z.string().max(500),
});
export type OrderInput = z.infer<typeof orderInputSchema>;

export const orderStatusInputSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});
export type OrderStatusInput = z.infer<typeof orderStatusInputSchema>;
