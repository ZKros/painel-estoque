/** Valores monetários são sempre inteiros em centavos, para evitar erros de ponto flutuante. */
export type Cents = number;

/** Datas trafegam como string ISO 8601. */
export type ISODate = string;

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: Cents;
  cost: Cents;
  stock: number;
  minStock: number;
  active: boolean;
  createdAt: ISODate;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  document: string;
  city: string;
  state: string;
  createdAt: ISODate;
}

export const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'canceled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  /** Preço unitário congelado no momento do pedido. */
  unitPrice: Cents;
}

export interface Order {
  id: string;
  number: number;
  customerId: string;
  customerName: string;
  status: OrderStatus;
  items: OrderItem[];
  discount: Cents;
  total: Cents;
  notes: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ListParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface OrderListParams extends ListParams {
  status?: OrderStatus;
  from?: ISODate;
  to?: ISODate;
}

export interface ProductListParams extends ListParams {
  category?: string;
  lowStock?: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}
