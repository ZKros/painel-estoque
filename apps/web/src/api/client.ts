import type {
  AuthResponse,
  Customer,
  CustomerInput,
  DashboardData,
  ListParams,
  LoginInput,
  Order,
  OrderInput,
  OrderListParams,
  OrderStatus,
  Paginated,
  Product,
  ProductInput,
  ProductListParams,
  Report,
  ReportParams,
  User,
} from '@painel/shared';

/**
 * Contrato único de acesso a dados. A tela não sabe se os dados vêm da API NestJS
 * ou do modo demonstração (localStorage): as duas implementações seguem esta interface.
 */
export interface ApiClient {
  auth: {
    login(input: LoginInput): Promise<AuthResponse>;
    me(): Promise<User>;
  };
  products: {
    list(params?: ProductListParams): Promise<Paginated<Product>>;
    all(): Promise<Product[]>;
    categories(): Promise<string[]>;
    create(input: ProductInput): Promise<Product>;
    update(id: string, input: ProductInput): Promise<Product>;
    remove(id: string): Promise<void>;
  };
  customers: {
    list(params?: ListParams): Promise<Paginated<Customer>>;
    all(): Promise<Customer[]>;
    create(input: CustomerInput): Promise<Customer>;
    update(id: string, input: CustomerInput): Promise<Customer>;
    remove(id: string): Promise<void>;
  };
  orders: {
    list(params?: OrderListParams): Promise<Paginated<Order>>;
    get(id: string): Promise<Order>;
    create(input: OrderInput): Promise<Order>;
    updateStatus(id: string, status: OrderStatus): Promise<Order>;
  };
  dashboard: {
    get(): Promise<DashboardData>;
  };
  reports: {
    get(params: ReportParams): Promise<Report>;
  };
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
