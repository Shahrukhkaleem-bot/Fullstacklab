import { Column, Entity, PrimaryColumn } from 'typeorm';

/** One line of the (single, shared) cart. */
@Entity('cart_items')
export class CartItem {
  @PrimaryColumn({ type: 'int' })
  productId: number;

  @Column({ type: 'int' })
  qty: number;
}
