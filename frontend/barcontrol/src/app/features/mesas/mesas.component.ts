import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { ApiService } from '@core/services/api.service';
import { AuthService } from '@core/services/auth.service';

interface Mesa {
  id: number;
  numero: number;
  nombre: string;
  capacidad: number;
  ubicacion: string;
  estado: 'libre' | 'ocupada' | 'en_consumo' | 'cerrada' | 'reservada';
  mesero_id: number | null;
  mesero_nombre: string | null;
  cuenta_id: number | null;
  cuenta_total: number | null;
}

@Component({
  selector: 'app-mesas',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatChipsModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="mesas-page">
      <header class="page-header">
        <div>
          <h1>Mesas</h1>
          <p class="text-secondary">Gestión de mesas y cuentas</p>
        </div>
        
        <div class="header-actions">
          <mat-chip-listbox (change)="filterByEstado($event.value)">
            <mat-chip-option value="">Todas</mat-chip-option>
            <mat-chip-option value="libre">Libres</mat-chip-option>
            <mat-chip-option value="ocupada">Ocupadas</mat-chip-option>
            <mat-chip-option value="en_consumo">En Consumo</mat-chip-option>
          </mat-chip-listbox>
        </div>
      </header>
      
      @if (loading()) {
        <div class="loading">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else {
        <!-- Leyenda -->
        <div class="legend">
          <span class="legend-item"><span class="dot libre"></span> Libre</span>
          <span class="legend-item"><span class="dot ocupada"></span> Ocupada</span>
          <span class="legend-item"><span class="dot en_consumo"></span> En Consumo</span>
          <span class="legend-item"><span class="dot cerrada"></span> Cerrada</span>
        </div>
        
        <!-- Grid de Mesas -->
        <div class="mesas-grid">
          @for (mesa of filteredMesas(); track mesa.id) {
            <div class="mesa-card" [class]="'estado-' + mesa.estado" 
                 [routerLink]="['/mesas', mesa.id]">
              <div class="mesa-header">
                <span class="mesa-numero">{{ mesa.numero }}</span>
                <span class="mesa-estado badge badge-{{ getEstadoClass(mesa.estado) }}">
                  {{ getEstadoLabel(mesa.estado) }}
                </span>
              </div>
              
              <div class="mesa-body">
                <div class="mesa-info">
                  <mat-icon>group</mat-icon>
                  <span>{{ mesa.capacidad }} personas</span>
                </div>
                <div class="mesa-info">
                  <mat-icon>place</mat-icon>
                  <span>{{ mesa.ubicacion | titlecase }}</span>
                </div>
                
                @if (mesa.mesero_nombre) {
                  <div class="mesa-info">
                    <mat-icon>person</mat-icon>
                    <span>{{ mesa.mesero_nombre }}</span>
                  </div>
                }
              </div>
              
              @if (mesa.cuenta_total !== null && mesa.cuenta_total > 0) {
                <div class="mesa-footer">
                  <span class="cuenta-total">
                    {{ mesa.cuenta_total | currency:'MXN':'symbol-narrow' }}
                  </span>
                </div>
              }
              
              <div class="mesa-actions" (click)="$event.stopPropagation()">
                <button mat-icon-button [matMenuTriggerFor]="mesaMenu">
                  <mat-icon>more_vert</mat-icon>
                </button>
                <mat-menu #mesaMenu="matMenu">
                  @if (mesa.estado === 'libre') {
                    <button mat-menu-item (click)="abrirCuenta(mesa)">
                      <mat-icon>add_circle</mat-icon>
                      <span>Abrir Cuenta</span>
                    </button>
                  }
                  @if (mesa.estado !== 'libre' && mesa.cuenta_id) {
                    <button mat-menu-item [routerLink]="['/mesas', mesa.id]">
                      <mat-icon>visibility</mat-icon>
                      <span>Ver Cuenta</span>
                    </button>
                    <button mat-menu-item [routerLink]="['/mesas', mesa.id]" [queryParams]="{action: 'pedido'}">
                      <mat-icon>add_shopping_cart</mat-icon>
                      <span>Nuevo Pedido</span>
                    </button>
                  }
                  @if (authService.hasRole(['administrador', 'cajero'])) {
                    <button mat-menu-item (click)="liberarMesa(mesa)" 
                            [disabled]="mesa.estado === 'libre'">
                      <mat-icon>cancel</mat-icon>
                      <span>Liberar Mesa</span>
                    </button>
                  }
                </mat-menu>
              </div>
            </div>
          }
        </div>
        
        @if (filteredMesas().length === 0) {
          <div class="empty-state">
            <mat-icon>grid_view</mat-icon>
            <p>No hay mesas con el filtro seleccionado</p>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .mesas-page {
      max-width: 1400px;
      margin: 0 auto;
    }
    
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: var(--spacing-lg);
      flex-wrap: wrap;
      gap: var(--spacing-md);
      
      h1 {
        margin-bottom: var(--spacing-xs);
      }
    }
    
    .loading {
      display: flex;
      justify-content: center;
      padding: var(--spacing-xl);
    }
    
    .legend {
      display: flex;
      gap: var(--spacing-lg);
      margin-bottom: var(--spacing-lg);
      flex-wrap: wrap;
    }
    
    .legend-item {
      display: flex;
      align-items: center;
      gap: var(--spacing-xs);
      font-size: 0.875rem;
      color: var(--text-secondary);
    }
    
    .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      
      &.libre { background: var(--mesa-libre); }
      &.ocupada { background: var(--mesa-ocupada); }
      &.en_consumo { background: var(--mesa-consumo); }
      &.cerrada { background: var(--mesa-cerrada); }
    }
    
    .mesas-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: var(--spacing-md);
    }
    
    .mesa-card {
      position: relative;
      background: var(--bg-card);
      border: 2px solid var(--border-color);
      border-radius: var(--border-radius);
      padding: var(--spacing-md);
      cursor: pointer;
      transition: all var(--transition-fast);
      
      &:hover {
        transform: translateY(-4px);
        box-shadow: var(--shadow-md);
      }
      
      &.estado-libre {
        border-color: var(--mesa-libre);
        &:hover { box-shadow: 0 4px 20px rgba(63, 185, 80, 0.2); }
      }
      &.estado-ocupada {
        border-color: var(--mesa-ocupada);
        &:hover { box-shadow: 0 4px 20px rgba(210, 153, 34, 0.2); }
      }
      &.estado-en_consumo {
        border-color: var(--mesa-consumo);
        &:hover { box-shadow: 0 4px 20px rgba(88, 166, 255, 0.2); }
      }
      &.estado-cerrada {
        border-color: var(--mesa-cerrada);
        &:hover { box-shadow: 0 4px 20px rgba(248, 81, 73, 0.2); }
      }
    }
    
    .mesa-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--spacing-md);
    }
    
    .mesa-numero {
      font-size: 2rem;
      font-weight: 700;
      font-family: 'Space Mono', monospace;
      color: var(--text-primary);
    }
    
    .mesa-estado {
      font-size: 0.7rem;
    }
    
    .mesa-body {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-xs);
    }
    
    .mesa-info {
      display: flex;
      align-items: center;
      gap: var(--spacing-xs);
      font-size: 0.875rem;
      color: var(--text-secondary);
      
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        color: var(--text-muted);
      }
    }
    
    .mesa-footer {
      margin-top: var(--spacing-md);
      padding-top: var(--spacing-sm);
      border-top: 1px solid var(--border-color);
    }
    
    .cuenta-total {
      font-size: 1.25rem;
      font-weight: 600;
      font-family: 'Space Mono', monospace;
      color: var(--primary);
    }
    
    .mesa-actions {
      position: absolute;
      top: var(--spacing-sm);
      right: var(--spacing-sm);
      opacity: 0;
      transition: opacity var(--transition-fast);
      
      .mesa-card:hover & {
        opacity: 1;
      }
    }
    
    .empty-state {
      text-align: center;
      padding: var(--spacing-xl);
      color: var(--text-muted);
      
      mat-icon {
        font-size: 64px;
        width: 64px;
        height: 64px;
        margin-bottom: var(--spacing-md);
      }
    }
    
    .badge-success { background: rgba(63, 185, 80, 0.15); color: var(--success); }
    .badge-warning { background: rgba(210, 153, 34, 0.15); color: var(--warning); }
    .badge-info { background: rgba(88, 166, 255, 0.15); color: var(--info); }
    .badge-danger { background: rgba(248, 81, 73, 0.15); color: var(--danger); }
  `]
})
export class MesasComponent implements OnInit {
  private api = inject(ApiService);
  private snackBar = inject(MatSnackBar);
  authService = inject(AuthService);
  
  mesas = signal<Mesa[]>([]);
  filteredMesas = signal<Mesa[]>([]);
  loading = signal(true);
  currentFilter = '';
  
  ngOnInit() {
    this.loadMesas();
  }
  
  loadMesas() {
    this.loading.set(true);
    this.api.getMesas().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.mesas.set(response.data);
          this.applyFilter();
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }
  
  filterByEstado(estado: string) {
    this.currentFilter = estado;
    this.applyFilter();
  }
  
  applyFilter() {
    if (!this.currentFilter) {
      this.filteredMesas.set(this.mesas());
    } else {
      this.filteredMesas.set(
        this.mesas().filter(m => m.estado === this.currentFilter)
      );
    }
  }
  
  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      'libre': 'Libre',
      'ocupada': 'Ocupada',
      'en_consumo': 'En Consumo',
      'cerrada': 'Cerrada',
      'reservada': 'Reservada'
    };
    return labels[estado] || estado;
  }
  
  getEstadoClass(estado: string): string {
    const classes: Record<string, string> = {
      'libre': 'success',
      'ocupada': 'warning',
      'en_consumo': 'info',
      'cerrada': 'danger',
      'reservada': 'purple'
    };
    return classes[estado] || 'info';
  }
  
  abrirCuenta(mesa: Mesa) {
    this.api.abrirCuenta(mesa.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Cuenta abierta correctamente', 'OK', { duration: 3000 });
          this.loadMesas();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error al abrir cuenta', 'OK', { duration: 3000 });
      }
    });
  }
  
  liberarMesa(mesa: Mesa) {
    if (confirm(`¿Liberar mesa ${mesa.numero}?`)) {
      this.api.liberarMesa(mesa.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.snackBar.open('Mesa liberada', 'OK', { duration: 3000 });
            this.loadMesas();
          }
        },
        error: (err) => {
          this.snackBar.open(err.error?.message || 'Error al liberar mesa', 'OK', { duration: 3000 });
        }
      });
    }
  }
}
