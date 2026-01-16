import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiService } from '@core/services/api.service';

interface PedidoItem {
  id: number;
  cantidad: number;
  notas: string;
  estado: string;
  producto: string;
  codigo: string;
}

interface Pedido {
  id: number;
  numero_pedido: string;
  estado: string;
  prioridad: string;
  notas_pedido: string;
  mesa_numero: number;
  mesa_nombre: string;
  mesero: string;
  created_at: string;
  minutos_espera: number;
  items: PedidoItem[];
}

@Component({
  selector: 'app-cocina',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTabsModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="cocina-page">
      <header class="page-header">
        <div>
          <h1>🔥 Cocina / Barra</h1>
          <p class="text-secondary">Pedidos pendientes de preparación</p>
        </div>
        
        <button mat-raised-button color="primary" (click)="loadPedidos()">
          <mat-icon>refresh</mat-icon>
          Actualizar
        </button>
      </header>
      
      <mat-tab-group (selectedTabChange)="onTabChange($event)">
        <mat-tab label="Cocina ({{ pedidosCocina().length }})">
          <ng-template matTabContent>
            <div class="pedidos-grid">
              @if (loading()) {
                <div class="loading">
                  <mat-spinner diameter="40"></mat-spinner>
                </div>
              } @else if (pedidosCocina().length === 0) {
                <div class="empty-state">
                  <mat-icon>dining</mat-icon>
                  <p>No hay pedidos pendientes en cocina</p>
                </div>
              } @else {
                @for (pedido of pedidosCocina(); track pedido.id) {
                  <div class="pedido-card" [class.urgente]="pedido.prioridad === 'urgente'"
                       [class.preparando]="pedido.estado === 'en_preparacion'">
                    <div class="pedido-header">
                      <div class="mesa-info">
                        <span class="mesa-numero">Mesa {{ pedido.mesa_numero }}</span>
                        <span class="pedido-numero">{{ pedido.numero_pedido }}</span>
                      </div>
                      <div class="tiempo" [class.alerta]="pedido.minutos_espera > 15">
                        <mat-icon>schedule</mat-icon>
                        {{ pedido.minutos_espera }} min
                      </div>
                    </div>
                    
                    @if (pedido.prioridad === 'urgente') {
                      <div class="urgente-badge">
                        <mat-icon>priority_high</mat-icon>
                        URGENTE
                      </div>
                    }
                    
                    <div class="pedido-items">
                      @for (item of pedido.items; track item.id) {
                        <div class="item" [class.done]="item.estado === 'listo'">
                          <span class="cantidad">{{ item.cantidad }}x</span>
                          <div class="item-info">
                            <span class="nombre">{{ item.producto }}</span>
                            @if (item.notas) {
                              <span class="notas">{{ item.notas }}</span>
                            }
                          </div>
                        </div>
                      }
                    </div>
                    
                    @if (pedido.notas_pedido) {
                      <div class="pedido-notas">
                        <mat-icon>note</mat-icon>
                        {{ pedido.notas_pedido }}
                      </div>
                    }
                    
                    <div class="pedido-footer">
                      <span class="mesero">{{ pedido.mesero }}</span>
                      <div class="acciones">
                        @if (pedido.estado === 'pendiente') {
                          <button mat-raised-button color="primary" 
                                  (click)="iniciarPreparacion(pedido)">
                            <mat-icon>play_arrow</mat-icon>
                            Preparar
                          </button>
                        } @else if (pedido.estado === 'en_preparacion') {
                          <button mat-raised-button color="accent" 
                                  (click)="marcarListo(pedido)">
                            <mat-icon>check</mat-icon>
                            Listo
                          </button>
                        }
                      </div>
                    </div>
                  </div>
                }
              }
            </div>
          </ng-template>
        </mat-tab>
        
        <mat-tab label="Barra ({{ pedidosBarra().length }})">
          <ng-template matTabContent>
            <div class="pedidos-grid">
              @if (loading()) {
                <div class="loading">
                  <mat-spinner diameter="40"></mat-spinner>
                </div>
              } @else if (pedidosBarra().length === 0) {
                <div class="empty-state">
                  <mat-icon>local_bar</mat-icon>
                  <p>No hay pedidos pendientes en barra</p>
                </div>
              } @else {
                @for (pedido of pedidosBarra(); track pedido.id) {
                  <div class="pedido-card" [class.urgente]="pedido.prioridad === 'urgente'"
                       [class.preparando]="pedido.estado === 'en_preparacion'">
                    <div class="pedido-header">
                      <div class="mesa-info">
                        <span class="mesa-numero">Mesa {{ pedido.mesa_numero }}</span>
                        <span class="pedido-numero">{{ pedido.numero_pedido }}</span>
                      </div>
                      <div class="tiempo" [class.alerta]="pedido.minutos_espera > 10">
                        <mat-icon>schedule</mat-icon>
                        {{ pedido.minutos_espera }} min
                      </div>
                    </div>
                    
                    <div class="pedido-items">
                      @for (item of pedido.items; track item.id) {
                        <div class="item">
                          <span class="cantidad">{{ item.cantidad }}x</span>
                          <div class="item-info">
                            <span class="nombre">{{ item.producto }}</span>
                            @if (item.notas) {
                              <span class="notas">{{ item.notas }}</span>
                            }
                          </div>
                        </div>
                      }
                    </div>
                    
                    <div class="pedido-footer">
                      <span class="mesero">{{ pedido.mesero }}</span>
                      <div class="acciones">
                        @if (pedido.estado === 'pendiente') {
                          <button mat-raised-button color="primary" 
                                  (click)="iniciarPreparacion(pedido)">
                            <mat-icon>play_arrow</mat-icon>
                            Preparar
                          </button>
                        } @else if (pedido.estado === 'en_preparacion') {
                          <button mat-raised-button color="accent" 
                                  (click)="marcarListo(pedido)">
                            <mat-icon>check</mat-icon>
                            Listo
                          </button>
                        }
                      </div>
                    </div>
                  </div>
                }
              }
            </div>
          </ng-template>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
  styles: [`
    .cocina-page {
      max-width: 1600px;
      margin: 0 auto;
    }
    
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--spacing-lg);
    }
    
    .loading, .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--spacing-xl);
      color: var(--text-muted);
      
      mat-icon {
        font-size: 64px;
        width: 64px;
        height: 64px;
        margin-bottom: var(--spacing-md);
      }
    }
    
    .pedidos-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: var(--spacing-md);
      padding: var(--spacing-md) 0;
    }
    
    .pedido-card {
      background: var(--bg-card);
      border: 2px solid var(--border-color);
      border-radius: var(--border-radius);
      padding: var(--spacing-md);
      transition: all var(--transition-fast);
      
      &:hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow-md);
      }
      
      &.urgente {
        border-color: var(--danger);
        background: rgba(248, 81, 73, 0.05);
      }
      
      &.preparando {
        border-color: var(--info);
        background: rgba(88, 166, 255, 0.05);
      }
    }
    
    .pedido-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: var(--spacing-md);
    }
    
    .mesa-info {
      display: flex;
      flex-direction: column;
    }
    
    .mesa-numero {
      font-size: 1.5rem;
      font-weight: 700;
      font-family: 'Space Mono', monospace;
    }
    
    .pedido-numero {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    
    .tiempo {
      display: flex;
      align-items: center;
      gap: var(--spacing-xs);
      font-family: 'Space Mono', monospace;
      font-weight: 600;
      
      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
      
      &.alerta {
        color: var(--danger);
        animation: pulse 1s infinite;
      }
    }
    
    .urgente-badge {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-xs);
      padding: var(--spacing-xs) var(--spacing-sm);
      background: var(--danger);
      color: white;
      border-radius: var(--border-radius-sm);
      font-size: 0.75rem;
      font-weight: 700;
      margin-bottom: var(--spacing-md);
      animation: pulse 1s infinite;
      
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
      }
    }
    
    .pedido-items {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-sm);
      margin-bottom: var(--spacing-md);
    }
    
    .item {
      display: flex;
      gap: var(--spacing-sm);
      padding: var(--spacing-sm);
      background: var(--bg-elevated);
      border-radius: var(--border-radius-sm);
      
      &.done {
        opacity: 0.5;
        text-decoration: line-through;
      }
    }
    
    .cantidad {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--primary);
      min-width: 40px;
    }
    
    .item-info {
      display: flex;
      flex-direction: column;
    }
    
    .nombre {
      font-weight: 500;
    }
    
    .notas {
      font-size: 0.75rem;
      color: var(--warning);
      font-style: italic;
    }
    
    .pedido-notas {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      padding: var(--spacing-sm);
      background: rgba(210, 153, 34, 0.1);
      border-radius: var(--border-radius-sm);
      font-size: 0.875rem;
      color: var(--warning);
      margin-bottom: var(--spacing-md);
      
      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }
    
    .pedido-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: var(--spacing-sm);
      border-top: 1px solid var(--border-color);
    }
    
    .mesero {
      font-size: 0.875rem;
      color: var(--text-muted);
    }
    
    .acciones {
      display: flex;
      gap: var(--spacing-sm);
    }
    
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.7; }
    }
  `]
})
export class CocinaComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private snackBar = inject(MatSnackBar);
  
  pedidosCocina = signal<Pedido[]>([]);
  pedidosBarra = signal<Pedido[]>([]);
  loading = signal(false);
  
  private refreshInterval: any;
  private currentTab = 'cocina';
  
  ngOnInit() {
    this.loadPedidos();
    // Auto-refresh cada 30 segundos
    this.refreshInterval = setInterval(() => this.loadPedidos(), 30000);
  }
  
  ngOnDestroy() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  }
  
  onTabChange(event: any) {
    this.currentTab = event.index === 0 ? 'cocina' : 'barra';
  }
  
  loadPedidos() {
    this.loading.set(true);
    
    // Cargar pedidos de cocina
    this.api.getPedidosPendientes('cocina').subscribe({
      next: (response) => {
        if (response.success) {
          this.pedidosCocina.set(response.data || []);
        }
      }
    });
    
    // Cargar pedidos de barra
    this.api.getPedidosPendientes('barra').subscribe({
      next: (response) => {
        if (response.success) {
          this.pedidosBarra.set(response.data || []);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }
  
  iniciarPreparacion(pedido: Pedido) {
    this.api.updateEstadoPedido(pedido.id, 'en_preparacion').subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open(`Preparando pedido ${pedido.numero_pedido}`, 'OK', { duration: 2000 });
          this.loadPedidos();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  marcarListo(pedido: Pedido) {
    this.api.updateEstadoPedido(pedido.id, 'listo').subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open(`¡Pedido ${pedido.numero_pedido} listo!`, 'OK', { duration: 2000 });
          this.loadPedidos();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
}
