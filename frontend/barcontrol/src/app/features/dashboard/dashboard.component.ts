import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiService } from '@core/services/api.service';
import { AuthService } from '@core/services/auth.service';

interface DashboardStats {
  ventas: {
    total_cuentas: number;
    total_ventas: number;
    total_efectivo: number;
    total_tarjeta: number;
    ticket_promedio: number;
  };
  cuentas_abiertas: { total: number; monto: number };
  pedidos: { total: number; entregados: number; en_proceso: number };
  alertas_stock: number;
  top_productos: { nombre: string; cantidad: number; total: number }[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="dashboard">
      <header class="page-header">
        <div>
          <h1>Dashboard</h1>
          <p class="text-secondary">Resumen del día - {{ fechaHoy }}</p>
        </div>
      </header>
      
      @if (loading()) {
        <div class="loading">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else {
        <!-- Stats Cards -->
        <div class="stats-grid">
          <div class="stat-card ventas">
            <div class="stat-icon">
              <mat-icon>attach_money</mat-icon>
            </div>
            <div class="stat-content">
              <span class="stat-label">Ventas del Día</span>
              <span class="stat-value">{{ stats()?.ventas?.total_ventas | currency:'MXN':'symbol-narrow' }}</span>
              <span class="stat-detail">{{ stats()?.ventas?.total_cuentas }} cuentas</span>
            </div>
          </div>
          
          <div class="stat-card efectivo">
            <div class="stat-icon">
              <mat-icon>payments</mat-icon>
            </div>
            <div class="stat-content">
              <span class="stat-label">Efectivo</span>
              <span class="stat-value">{{ stats()?.ventas?.total_efectivo | currency:'MXN':'symbol-narrow' }}</span>
            </div>
          </div>
          
          <div class="stat-card tarjeta">
            <div class="stat-icon">
              <mat-icon>credit_card</mat-icon>
            </div>
            <div class="stat-content">
              <span class="stat-label">Tarjeta</span>
              <span class="stat-value">{{ stats()?.ventas?.total_tarjeta | currency:'MXN':'symbol-narrow' }}</span>
            </div>
          </div>
          
          <div class="stat-card ticket">
            <div class="stat-icon">
              <mat-icon>receipt</mat-icon>
            </div>
            <div class="stat-content">
              <span class="stat-label">Ticket Promedio</span>
              <span class="stat-value">{{ stats()?.ventas?.ticket_promedio | currency:'MXN':'symbol-narrow' }}</span>
            </div>
          </div>
        </div>
        
        <!-- Quick Actions & Status -->
        <div class="dashboard-grid">
          <!-- Accesos Rápidos -->
          <div class="card">
            <div class="card-header">
              <h3>Acciones Rápidas</h3>
            </div>
            <div class="card-body">
              <div class="quick-actions">
                <a routerLink="/mesas" class="action-btn">
                  <mat-icon>grid_view</mat-icon>
                  <span>Ver Mesas</span>
                </a>
                <a routerLink="/pedidos" class="action-btn">
                  <mat-icon>receipt</mat-icon>
                  <span>Pedidos</span>
                </a>
                @if (authService.hasRole(['administrador', 'cocina', 'bartender'])) {
                  <a routerLink="/cocina" class="action-btn">
                    <mat-icon>restaurant</mat-icon>
                    <span>Cocina</span>
                  </a>
                }
                @if (authService.hasRole(['administrador', 'cajero'])) {
                  <a routerLink="/cierres" class="action-btn">
                    <mat-icon>assessment</mat-icon>
                    <span>Cierres</span>
                  </a>
                }
              </div>
            </div>
          </div>
          
          <!-- Estado Actual -->
          <div class="card">
            <div class="card-header">
              <h3>Estado Actual</h3>
            </div>
            <div class="card-body">
              <div class="status-list">
                <div class="status-item">
                  <div class="status-info">
                    <mat-icon class="text-warning">grid_view</mat-icon>
                    <span>Cuentas Abiertas</span>
                  </div>
                  <div class="status-value">
                    <span class="number">{{ stats()?.cuentas_abiertas?.total || 0 }}</span>
                    <span class="amount">{{ stats()?.cuentas_abiertas?.monto | currency:'MXN':'symbol-narrow' }}</span>
                  </div>
                </div>
                
                <div class="status-item">
                  <div class="status-info">
                    <mat-icon class="text-info">pending</mat-icon>
                    <span>Pedidos en Proceso</span>
                  </div>
                  <div class="status-value">
                    <span class="number">{{ stats()?.pedidos?.en_proceso || 0 }}</span>
                  </div>
                </div>
                
                <div class="status-item">
                  <div class="status-info">
                    <mat-icon class="text-success">check_circle</mat-icon>
                    <span>Pedidos Entregados</span>
                  </div>
                  <div class="status-value">
                    <span class="number">{{ stats()?.pedidos?.entregados || 0 }}</span>
                  </div>
                </div>
                
                @if ((stats()?.alertas_stock || 0) > 0) {
                  <div class="status-item alert">
                    <div class="status-info">
                      <mat-icon class="text-danger">warning</mat-icon>
                      <span>Alertas de Stock</span>
                    </div>
                    <div class="status-value">
                      <span class="number danger">{{ stats()?.alertas_stock }}</span>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
          
          <!-- Top Productos -->
          <div class="card span-2">
            <div class="card-header">
              <h3>Productos Más Vendidos</h3>
            </div>
            <div class="card-body">
              @if (stats()?.top_productos?.length) {
                <div class="top-productos">
                  @for (producto of stats()?.top_productos; track producto.nombre; let i = $index) {
                    <div class="producto-item">
                      <span class="rank">{{ i + 1 }}</span>
                      <div class="producto-info">
                        <span class="producto-nombre">{{ producto.nombre }}</span>
                        <span class="producto-cantidad">{{ producto.cantidad }} unidades</span>
                      </div>
                      <span class="producto-total">{{ producto.total | currency:'MXN':'symbol-narrow' }}</span>
                    </div>
                  }
                </div>
              } @else {
                <p class="text-muted text-center">No hay ventas registradas hoy</p>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard {
      max-width: 1400px;
      margin: 0 auto;
    }
    
    .page-header {
      margin-bottom: var(--spacing-lg);
      
      h1 {
        margin-bottom: var(--spacing-xs);
      }
    }
    
    .loading {
      display: flex;
      justify-content: center;
      padding: var(--spacing-xl);
    }
    
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: var(--spacing-md);
      margin-bottom: var(--spacing-lg);
    }
    
    .stat-card {
      display: flex;
      align-items: center;
      gap: var(--spacing-md);
      padding: var(--spacing-lg);
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius);
      
      &.ventas .stat-icon { background: rgba(63, 185, 80, 0.15); color: var(--success); }
      &.efectivo .stat-icon { background: rgba(255, 107, 53, 0.15); color: var(--primary); }
      &.tarjeta .stat-icon { background: rgba(88, 166, 255, 0.15); color: var(--info); }
      &.ticket .stat-icon { background: rgba(163, 113, 247, 0.15); color: #A371F7; }
    }
    
    .stat-icon {
      width: 56px;
      height: 56px;
      border-radius: var(--border-radius);
      display: flex;
      align-items: center;
      justify-content: center;
      
      mat-icon {
        font-size: 28px;
        width: 28px;
        height: 28px;
      }
    }
    
    .stat-content {
      display: flex;
      flex-direction: column;
    }
    
    .stat-label {
      font-size: 0.75rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .stat-value {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-primary);
      font-family: 'Space Mono', monospace;
    }
    
    .stat-detail {
      font-size: 0.75rem;
      color: var(--text-secondary);
    }
    
    .dashboard-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: var(--spacing-md);
    }
    
    .span-2 {
      grid-column: span 2;
    }
    
    .quick-actions {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: var(--spacing-sm);
    }
    
    .action-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--spacing-sm);
      padding: var(--spacing-md);
      background: var(--bg-elevated);
      border-radius: var(--border-radius-sm);
      color: var(--text-secondary);
      transition: all var(--transition-fast);
      
      &:hover {
        background: var(--bg-hover);
        color: var(--primary);
        transform: translateY(-2px);
      }
      
      mat-icon {
        font-size: 28px;
        width: 28px;
        height: 28px;
      }
      
      span {
        font-size: 0.875rem;
        font-weight: 500;
      }
    }
    
    .status-list {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-sm);
    }
    
    .status-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--spacing-sm);
      border-radius: var(--border-radius-sm);
      
      &.alert {
        background: rgba(248, 81, 73, 0.1);
      }
    }
    
    .status-info {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      color: var(--text-secondary);
    }
    
    .status-value {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      
      .number {
        font-size: 1.25rem;
        font-weight: 600;
        font-family: 'Space Mono', monospace;
        
        &.danger {
          color: var(--danger);
        }
      }
      
      .amount {
        font-size: 0.875rem;
        color: var(--text-muted);
      }
    }
    
    .top-productos {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-sm);
    }
    
    .producto-item {
      display: flex;
      align-items: center;
      gap: var(--spacing-md);
      padding: var(--spacing-sm);
      border-radius: var(--border-radius-sm);
      
      &:hover {
        background: var(--bg-hover);
      }
    }
    
    .rank {
      width: 28px;
      height: 28px;
      background: var(--bg-elevated);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      font-size: 0.875rem;
      color: var(--primary);
    }
    
    .producto-info {
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    
    .producto-nombre {
      font-weight: 500;
    }
    
    .producto-cantidad {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    
    .producto-total {
      font-family: 'Space Mono', monospace;
      font-weight: 600;
    }
    
    .text-success { color: var(--success) !important; }
    .text-warning { color: var(--warning) !important; }
    .text-danger { color: var(--danger) !important; }
    .text-info { color: var(--info) !important; }
    
    @media (max-width: 768px) {
      .dashboard-grid {
        grid-template-columns: 1fr;
      }
      
      .span-2 {
        grid-column: span 1;
      }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);
  authService = inject(AuthService);
  
  stats = signal<DashboardStats | null>(null);
  loading = signal(true);
  
  fechaHoy = new Date().toLocaleDateString('es-MX', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  
  ngOnInit() {
    this.loadStats();
  }
  
  loadStats() {
    this.loading.set(true);
    this.api.getResumenDia().subscribe({
      next: (response) => {
        if (response.success) {
          this.stats.set(response.data);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }
}
