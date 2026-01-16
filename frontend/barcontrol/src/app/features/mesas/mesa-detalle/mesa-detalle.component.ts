import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiService } from '@core/services/api.service';

@Component({
  selector: 'app-mesa-detalle',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="mesa-detalle">
      @if (loading()) {
        <div class="loading">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else if (mesa()) {
        <!-- Header -->
        <header class="page-header">
          <div class="header-info">
            <button mat-icon-button routerLink="/mesas">
              <mat-icon>arrow_back</mat-icon>
            </button>
            <div>
              <h1>Mesa {{ mesa()?.numero }}</h1>
              <div class="header-meta">
                <span class="badge badge-{{ getEstadoClass(mesa()?.estado || '') }}">
                  {{ getEstadoLabel(mesa()?.estado || '') }}
                </span>
                <span class="text-secondary">{{ mesa()?.ubicacion | titlecase }}</span>
              </div>
            </div>
          </div>
          
          <div class="header-actions">
            @if (mesa()?.estado !== 'libre') {
              <button mat-raised-button color="primary" (click)="showNuevoPedido = !showNuevoPedido">
                <mat-icon>add_shopping_cart</mat-icon>
                Nuevo Pedido
              </button>
              <button mat-raised-button (click)="cerrarCuenta()" 
                      [disabled]="mesa()?.cuenta_estado === 'cerrada'">
                <mat-icon>receipt</mat-icon>
                Cerrar Cuenta
              </button>
            }
          </div>
        </header>
        
        <div class="content-grid">
          <!-- Cuenta Info -->
          <div class="card cuenta-card">
            <div class="card-header">
              <h3>Cuenta #{{ mesa()?.cuenta_id }}</h3>
              <span class="cuenta-total mono">
                {{ mesa()?.cuenta_total || 0 | currency:'MXN':'symbol-narrow' }}
              </span>
            </div>
            <div class="card-body">
              <div class="cuenta-details">
                <div class="detail-row">
                  <span>Subtotal</span>
                  <span class="mono">{{ mesa()?.subtotal || 0 | currency:'MXN':'symbol-narrow' }}</span>
                </div>
                <div class="detail-row">
                  <span>IVA (16%)</span>
                  <span class="mono">{{ mesa()?.impuestos || 0 | currency:'MXN':'symbol-narrow' }}</span>
                </div>
                <div class="detail-row total">
                  <span>Total</span>
                  <span class="mono">{{ mesa()?.cuenta_total || 0 | currency:'MXN':'symbol-narrow' }}</span>
                </div>
              </div>
              
              @if (mesa()?.mesero_nombre) {
                <div class="mesero-info">
                  <mat-icon>person</mat-icon>
                  <span>Atendido por: {{ mesa()?.mesero_nombre }}</span>
                </div>
              }
            </div>
          </div>
          
          <!-- Nuevo Pedido -->
          @if (showNuevoPedido) {
            <div class="card pedido-card animate-fade-in">
              <div class="card-header">
                <h3>Nuevo Pedido</h3>
                <button mat-icon-button (click)="showNuevoPedido = false">
                  <mat-icon>close</mat-icon>
                </button>
              </div>
              <div class="card-body">
                <div class="productos-selector">
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Buscar producto</mat-label>
                    <input matInput [(ngModel)]="searchProducto" placeholder="Nombre del producto">
                    <mat-icon matPrefix>search</mat-icon>
                  </mat-form-field>
                  
                  <div class="productos-list">
                    @for (producto of filteredProductos(); track producto.id) {
                      <div class="producto-item" (click)="addToCart(producto)">
                        <div class="producto-info">
                          <span class="producto-nombre">{{ producto.nombre }}</span>
                          <span class="producto-categoria">{{ producto.categoria }}</span>
                        </div>
                        <span class="producto-precio mono">
                          {{ producto.precio | currency:'MXN':'symbol-narrow' }}
                        </span>
                      </div>
                    }
                  </div>
                </div>
                
                @if (cart().length > 0) {
                  <div class="cart">
                    <h4>Pedido Actual</h4>
                    @for (item of cart(); track item.producto_id) {
                      <div class="cart-item">
                        <button mat-icon-button (click)="removeFromCart(item)">
                          <mat-icon>remove_circle</mat-icon>
                        </button>
                        <span class="item-qty">{{ item.cantidad }}x</span>
                        <span class="item-name">{{ item.nombre }}</span>
                        <span class="item-total mono">
                          {{ item.cantidad * item.precio | currency:'MXN':'symbol-narrow' }}
                        </span>
                        <button mat-icon-button (click)="addToCart(item)">
                          <mat-icon>add_circle</mat-icon>
                        </button>
                      </div>
                    }
                    
                    <div class="cart-total">
                      <span>Total Pedido:</span>
                      <span class="mono">{{ cartTotal() | currency:'MXN':'symbol-narrow' }}</span>
                    </div>
                    
                    <button mat-raised-button color="primary" class="w-full" 
                            (click)="enviarPedido()" [disabled]="enviando()">
                      @if (enviando()) {
                        <mat-spinner diameter="20"></mat-spinner>
                      } @else {
                        <mat-icon>send</mat-icon>
                        Enviar Pedido
                      }
                    </button>
                  </div>
                }
              </div>
            </div>
          }
          
          <!-- Pedidos de la Mesa -->
          <div class="card pedidos-list-card">
            <div class="card-header">
              <h3>Pedidos</h3>
            </div>
            <div class="card-body">
              @if (mesa()?.pedidos?.length) {
                @for (pedido of groupedPedidos(); track pedido.numero_pedido) {
                  <div class="pedido-group">
                    <div class="pedido-header">
                      <span class="pedido-numero">{{ pedido.numero_pedido }}</span>
                      <span class="badge badge-{{ getEstadoPedidoClass(pedido.estado) }}">
                        {{ pedido.estado | titlecase }}
                      </span>
                    </div>
                    <div class="pedido-items">
                      @for (item of pedido.items; track item.producto) {
                        <div class="pedido-item">
                          <span class="qty">{{ item.cantidad }}x</span>
                          <span class="name">{{ item.producto }}</span>
                          <span class="mono">{{ item.subtotal | currency:'MXN':'symbol-narrow' }}</span>
                        </div>
                      }
                    </div>
                  </div>
                }
              } @else {
                <p class="text-muted text-center">No hay pedidos aún</p>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .mesa-detalle {
      max-width: 1200px;
      margin: 0 auto;
    }
    
    .loading {
      display: flex;
      justify-content: center;
      padding: var(--spacing-xl);
    }
    
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--spacing-lg);
      flex-wrap: wrap;
      gap: var(--spacing-md);
    }
    
    .header-info {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
    }
    
    .header-meta {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      margin-top: var(--spacing-xs);
    }
    
    .header-actions {
      display: flex;
      gap: var(--spacing-sm);
    }
    
    .content-grid {
      display: grid;
      grid-template-columns: 1fr 2fr;
      gap: var(--spacing-md);
    }
    
    .cuenta-card {
      height: fit-content;
    }
    
    .cuenta-total {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--primary);
    }
    
    .cuenta-details {
      margin-bottom: var(--spacing-md);
    }
    
    .detail-row {
      display: flex;
      justify-content: space-between;
      padding: var(--spacing-xs) 0;
      
      &.total {
        border-top: 1px solid var(--border-color);
        margin-top: var(--spacing-sm);
        padding-top: var(--spacing-sm);
        font-weight: 600;
        font-size: 1.1rem;
      }
    }
    
    .mesero-info {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      color: var(--text-secondary);
      font-size: 0.875rem;
      
      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }
    
    .pedido-card {
      grid-column: span 2;
    }
    
    .productos-selector {
      max-height: 300px;
      overflow-y: auto;
    }
    
    .productos-list {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-xs);
    }
    
    .producto-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--spacing-sm);
      background: var(--bg-elevated);
      border-radius: var(--border-radius-sm);
      cursor: pointer;
      transition: all var(--transition-fast);
      
      &:hover {
        background: var(--bg-hover);
        transform: translateX(4px);
      }
    }
    
    .producto-info {
      display: flex;
      flex-direction: column;
    }
    
    .producto-nombre {
      font-weight: 500;
    }
    
    .producto-categoria {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    
    .producto-precio {
      font-weight: 600;
    }
    
    .cart {
      margin-top: var(--spacing-md);
      padding-top: var(--spacing-md);
      border-top: 1px solid var(--border-color);
      
      h4 {
        margin-bottom: var(--spacing-sm);
      }
    }
    
    .cart-item {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      padding: var(--spacing-xs) 0;
    }
    
    .item-qty {
      font-weight: 600;
      min-width: 30px;
    }
    
    .item-name {
      flex: 1;
    }
    
    .item-total {
      font-weight: 500;
    }
    
    .cart-total {
      display: flex;
      justify-content: space-between;
      padding: var(--spacing-md) 0;
      font-size: 1.1rem;
      font-weight: 600;
      border-top: 1px solid var(--border-color);
      margin: var(--spacing-md) 0;
    }
    
    .pedidos-list-card {
      grid-column: 2;
    }
    
    .pedido-group {
      padding: var(--spacing-md);
      background: var(--bg-elevated);
      border-radius: var(--border-radius-sm);
      margin-bottom: var(--spacing-sm);
    }
    
    .pedido-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--spacing-sm);
    }
    
    .pedido-numero {
      font-weight: 600;
      font-size: 0.875rem;
      color: var(--text-muted);
    }
    
    .pedido-items {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-xs);
    }
    
    .pedido-item {
      display: flex;
      gap: var(--spacing-sm);
      font-size: 0.875rem;
      
      .qty {
        color: var(--text-muted);
        min-width: 30px;
      }
      
      .name {
        flex: 1;
      }
    }
    
    .badge-success { background: rgba(63, 185, 80, 0.15); color: var(--success); }
    .badge-warning { background: rgba(210, 153, 34, 0.15); color: var(--warning); }
    .badge-info { background: rgba(88, 166, 255, 0.15); color: var(--info); }
    .badge-danger { background: rgba(248, 81, 73, 0.15); color: var(--danger); }
    
    @media (max-width: 768px) {
      .content-grid {
        grid-template-columns: 1fr;
      }
      
      .pedido-card, .pedidos-list-card {
        grid-column: span 1;
      }
    }
  `]
})
export class MesaDetalleComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);
  
  mesa = signal<any>(null);
  productos = signal<any[]>([]);
  loading = signal(true);
  showNuevoPedido = false;
  searchProducto = '';
  
  cart = signal<any[]>([]);
  enviando = signal(false);
  
  ngOnInit() {
    const id = this.route.snapshot.params['id'];
    this.loadMesa(id);
    this.loadProductos();
    
    if (this.route.snapshot.queryParams['action'] === 'pedido') {
      this.showNuevoPedido = true;
    }
  }
  
  loadMesa(id: number) {
    this.loading.set(true);
    this.api.getMesa(id).subscribe({
      next: (response) => {
        if (response.success) {
          this.mesa.set(response.data);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.router.navigate(['/mesas']);
      }
    });
  }
  
  loadProductos() {
    this.api.getInventario({ disponible: 'true' }).subscribe({
      next: (response) => {
        if (response.success) {
          this.productos.set(response.data || []);
        }
      }
    });
  }
  
  filteredProductos() {
    if (!this.searchProducto) return this.productos().slice(0, 10);
    const search = this.searchProducto.toLowerCase();
    return this.productos().filter(p => 
      p.nombre.toLowerCase().includes(search)
    ).slice(0, 10);
  }
  
  groupedPedidos() {
    const pedidos = this.mesa()?.pedidos || [];
    const grouped: Record<string, any> = {};
    
    for (const p of pedidos) {
      if (!grouped[p.numero_pedido]) {
        grouped[p.numero_pedido] = {
          numero_pedido: p.numero_pedido,
          estado: p.estado,
          items: []
        };
      }
      grouped[p.numero_pedido].items.push(p);
    }
    
    return Object.values(grouped);
  }
  
  addToCart(producto: any) {
    const currentCart = this.cart();
    const existing = currentCart.find(i => i.producto_id === producto.id || i.producto_id === producto.producto_id);
    
    if (existing) {
      existing.cantidad++;
      this.cart.set([...currentCart]);
    } else {
      this.cart.set([...currentCart, {
        producto_id: producto.id || producto.producto_id,
        nombre: producto.nombre,
        precio: producto.precio,
        cantidad: 1
      }]);
    }
  }
  
  removeFromCart(item: any) {
    const currentCart = this.cart();
    const existing = currentCart.find(i => i.producto_id === item.producto_id);
    
    if (existing && existing.cantidad > 1) {
      existing.cantidad--;
      this.cart.set([...currentCart]);
    } else {
      this.cart.set(currentCart.filter(i => i.producto_id !== item.producto_id));
    }
  }
  
  cartTotal() {
    return this.cart().reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
  }
  
  enviarPedido() {
    if (!this.mesa()?.cuenta_id || this.cart().length === 0) return;
    
    this.enviando.set(true);
    
    const pedido = {
      cuenta_id: this.mesa().cuenta_id,
      items: this.cart().map(i => ({
        producto_id: i.producto_id,
        cantidad: i.cantidad
      }))
    };
    
    this.api.createPedido(pedido).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Pedido enviado correctamente', 'OK', { duration: 3000 });
          this.cart.set([]);
          this.showNuevoPedido = false;
          this.loadMesa(this.mesa().id);
        }
        this.enviando.set(false);
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error al enviar pedido', 'OK', { duration: 3000 });
        this.enviando.set(false);
      }
    });
  }
  
  cerrarCuenta() {
    if (!this.mesa()?.cuenta_id) return;
    
    this.api.cerrarCuenta(this.mesa().cuenta_id).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Cuenta cerrada, lista para cobro', 'OK', { duration: 3000 });
          this.router.navigate(['/cuentas']);
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error al cerrar cuenta', 'OK', { duration: 3000 });
      }
    });
  }
  
  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      'libre': 'Libre', 'ocupada': 'Ocupada', 'en_consumo': 'En Consumo',
      'cerrada': 'Cerrada', 'reservada': 'Reservada'
    };
    return labels[estado] || estado;
  }
  
  getEstadoClass(estado: string): string {
    const classes: Record<string, string> = {
      'libre': 'success', 'ocupada': 'warning', 'en_consumo': 'info',
      'cerrada': 'danger', 'reservada': 'purple'
    };
    return classes[estado] || 'info';
  }
  
  getEstadoPedidoClass(estado: string): string {
    const classes: Record<string, string> = {
      'pendiente': 'warning', 'en_preparacion': 'info', 'listo': 'success',
      'entregado': 'success', 'cancelado': 'danger'
    };
    return classes[estado] || 'info';
  }
}
