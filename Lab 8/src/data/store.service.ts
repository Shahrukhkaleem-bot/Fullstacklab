import { Injectable } from '@nestjs/common';

export interface Product {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  oldPrice: number | null;
  stock: number;
  badge: string | null;
  icon: string | null;
}

export interface Review {
  id: number;
  productId: number;
  name: string;
  rating: number;
  text: string;
}

export interface CartLine {
  productId: number;
  qty: number;
}

export interface OrderItem {
  productId: number;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  items: OrderItem[];
  total: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  shipName: string;
  address: string;
  city: string;
  createdAt: string;
}

const P = (
  id: number, name: string, category: string, description: string,
  price: number, oldPrice: number | null, stock: number, badge: string | null, icon: string
): Product => ({ id, name, category, description, price, oldPrice, stock, badge, icon });

/** Shared in-memory data used by every feature module (Lab 8 has no database yet). */
@Injectable()
export class StoreService {
  products: Product[] = [
    P(1, 'Wireless Earbuds Pro', 'Audio', 'Active noise cancellation and 30-hour battery.', 7999, 9999, 25, 'Sale', 'bi-earbuds'),
    P(2, 'Smart Watch X2', 'Wearables', 'AMOLED display, heart-rate tracking and GPS.', 14999, null, 12, 'New', 'bi-smartwatch'),
    P(3, 'Mechanical Keyboard', 'Accessories', 'Hot-swappable switches and RGB backlight.', 11499, null, 18, null, 'bi-keyboard'),
    P(4, 'Gaming Mouse', 'Accessories', '26,000 DPI sensor, 6 programmable buttons.', 4499, null, 40, null, 'bi-mouse'),
    P(5, 'Bluetooth Speaker', 'Audio', '360 degree sound and waterproof IP67 body.', 6499, null, 20, null, 'bi-speaker'),
    P(6, 'Laptop Backpack', 'Bags', 'Fits 15.6 inch laptops, USB charging port.', 3999, 4999, 30, 'Sale', 'bi-backpack'),
    P(7, 'Power Bank 20000mAh', 'Accessories', '22.5 W fast charging, USB-C in/out.', 5499, null, 35, null, 'bi-battery-charging'),
    P(8, 'Noise-Cancelling Headphones', 'Audio', 'Over-ear adaptive ANC, 35-hour battery.', 18999, null, 8, 'Best seller', 'bi-headphones')
  ];

  reviews: Review[] = [
    { id: 1, productId: 1, name: 'Hamza A.', rating: 5, text: 'Bass is amazing for the price.' },
    { id: 2, productId: 2, name: 'Usman R.', rating: 5, text: 'Battery lasts more than a week.' },
    { id: 3, productId: 3, name: 'Bilal N.', rating: 5, text: 'Typing on this feels so good.' }
  ];

  cart: CartLine[] = [];
  orders: Order[] = [];

  private nextProductId = 9;
  private nextReviewId = 4;
  private nextOrderNo = 1001;

  newProductId() { return this.nextProductId++; }
  newReviewId() { return this.nextReviewId++; }
  newOrderId() { return `TN-${this.nextOrderNo++}`; }
}
