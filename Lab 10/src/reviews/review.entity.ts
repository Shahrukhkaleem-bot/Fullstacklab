import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('reviews')
export class Review {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  productId: number;

  @Column({ length: 40 })
  name: string;

  @Column({ type: 'int' })
  rating: number;

  @Column({ length: 300 })
  text: string;

  @CreateDateColumn()
  createdAt: Date;
}
