import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

@Entity('orders')
export class Order {
  @PrimaryColumn({ length: 20 })
  id: string;

  @Column({ type: 'varchar', length: 12, default: 'pending' })
  status: OrderStatus;

  @Column({ type: 'int' })
  total: number;

  @Column({ length: 60 })
  shipName: string;

  @Column({ length: 120 })
  address: string;

  @Column({ length: 40 })
  city: string;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true, eager: true })
  items: OrderItem[];
}

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  productId: number;

  @Column({ length: 80 })
  name: string;

  @Column({ type: 'int' })
  price: number;

  @Column({ type: 'int' })
  qty: number;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Order;
}
