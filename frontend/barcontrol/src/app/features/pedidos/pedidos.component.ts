import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiService } from '@core/services/api.service';

@Component({
  selector: 'app-pedidos',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatChipsModule,
    MatTableModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="pedidos-page">
      <header class="page-header">
        <div>
          <h1>Pedidos</h1>
          <p class="text-secondary">Seguimiento de pedidos del día</p>
        </div>
        
        <button mat-raised-button color="primary" (click)="loadPedidos()">
          <mat-icon>refresh</mat-icon>
          Actualizar
        </button>
      </header>
      
      <div class="filters">
        <mat-chip-listbox (change)="filterByEstado($event.value)">
          <mat-chip-option value="">Todos</mat-chip-option>
          <mat-chip-option value="pendiente">Pendientes</mat-chip-option>
          <mat-chip-option value="en_preparacion">En Preparación</mat-chip-option>
          <mat-chip-option value="listo">Listos</mat-chip-option>
          <mat-chip-option value="entregado">Entregados</mat-chip-option>
        </mat-chip-listbox>
      </div>
      
      @if (loading()) {
        <div class="loading">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else {
        <div class="table-container">
          <table mat-table [dataSource]="filteredPedidos()">
            <ng-container matColumnDef="numero">
              <th mat-header-cell *matHeaderCellDef>Pedido</th>
              <td mat-cell *matCellDef="let pedido">
                <span class="mono">{{ pedido.numero_pedido }}</span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="mesa">
              <th mat-header-cell *matHeaderCellDef>Mesa</th>
              <td mat-cell *matCellDef="let pedido">
                <strong>{{ pedido.mesa_numero }}</strong>
                <br>
                <small class="text-muted">{{ pedido.mesa_nombre }}</small>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="destino">
              <th mat-header-cell *matHeaderCellDef>Destino</th>
              <td mat-cell *matCellDef="let pedido">
                <span class="badge badge-{{ pedido.destino === 'cocina' ? 'warning' : 'info' }}">
                  {{ pedido.destino | titlecase }}
                </span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="estado">
              <th mat-header-cell *matHeaderCellDef>Estado</th>
              <td mat-cell *matCellDef="let pedido">
                <span class="badge badge-{{ getEstadoClass(pedido.estado) }}">
                  {{ getEstadoLabel(pedido.estado) }}
                </span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="mesero">
              <th mat-header-cell *matHeaderCellDef>Mesero</th>
              <td mat-cell *matCellDef="let pedido">{{ pedido.mesero_nombre }}</td>
            </ng-container>
            
            <ng-container matColumnDef="hora">
              <th mat-header-cell *matHeaderCellDef>Hora</th>
              <td mat-cell *matCellDef="let pedido">
                {{ pedido.created_at | date:'HH:mm' }}
              </td>
            </ng-container>
            
            <ng-container matColumnDef="acciones">
              <th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let pedido">
                @if (pedido.estado === 'pendiente' && pedido.destino === 'directo') {
                  <button mat-raised-button color="primary" (click)="marcarEntregado(pedido)">
                    <mat-icon>check</mat-icon>
                    Entregar
                  </button>
                }
                @if (pedido.estado === 'pendiente' && pedido.destino !== 'directo') {
                  <button mat-stroked-button (click)="marcarPreparando(pedido)">
                    <mat-icon>play_arrow</mat-icon>
                    Preparar
                  </button>
                }
                @if (pedido.estado === 'en_preparacion') {
                  <button mat-raised-button color="accent" (click)="marcarListo(pedido)">
                    <mat-icon>done</mat-icon>
                    Listo
                  </button>
                }
                @if (pedido.estado === 'listo') {
                  <button mat-raised-button color="primary" (click)="marcarEntregado(pedido)">
                    <mat-icon>check</mat-icon>
                    Entregar
                  </button>
                }
              </td>
            </ng-container>
            
            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
          </table>
        </div>
        
        @if (filteredPedidos().length === 0) {
          <div class="empty-state">
            <mat-icon>receipt</mat-icon>
            <p>No hay pedidos con el filtro seleccionado</p>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .pedidos-page {
      max-width: 1200px;
      margin: 0 auto;
    }
    
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--spacing-lg);
    }
    
    .filters {
      margin-bottom: var(--spacing-md);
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
    
    .badge-success { background: rgba(63, 185, 80, 0.15); color: var(--success); }
    .badge-warning { background: rgba(210, 153, 34, 0.15); color: var(--warning); }
    .badge-info { background: rgba(88, 166, 255, 0.15); color: var(--info); }
    .badge-danger { background: rgba(248, 81, 73, 0.15); color: var(--danger); }
    .badge-purple { background: rgba(163, 113, 247, 0.15); color: #A371F7; }
  `]
})
export class PedidosComponent implements OnInit {
  private api = inject(ApiService);
  private snackBar = inject(MatSnackBar);
  
  pedidos = signal<any[]>([]);
  filteredPedidos = signal<any[]>([]);
  loading = signal(true);
  currentFilter = '';
  
  displayedColumns = ['numero', 'mesa', 'destino', 'estado', 'mesero', 'hora', 'acciones'];
  
  ngOnInit() {
    this.loadPedidos();
  }
  
  loadPedidos() {
    this.loading.set(true);
    this.api.getPedidos().subscribe({
      next: (response) => {
        if (response.success) {
          this.pedidos.set(response.data || []);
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
      this.filteredPedidos.set(this.pedidos());
    } else {
      this.filteredPedidos.set(
        this.pedidos().filter(p => p.estado === this.currentFilter)
      );
    }
  }
  
  marcarPreparando(pedido: any) {
    this.api.updateEstadoPedido(pedido.id, 'en_preparacion').subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Pedido en preparación', 'OK', { duration: 2000 });
          this.loadPedidos();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  marcarListo(pedido: any) {
    this.api.updateEstadoPedido(pedido.id, 'listo').subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Pedido listo para entregar', 'OK', { duration: 2000 });
          this.loadPedidos();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  marcarEntregado(pedido: any) {
    this.api.updateEstadoPedido(pedido.id, 'entregado').subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Pedido entregado', 'OK', { duration: 2000 });
          this.loadPedidos();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      'pendiente': 'Pendiente',
      'en_preparacion': 'Preparando',
      'listo': 'Listo',
      'entregado': 'Entregado',
      'cancelado': 'Cancelado'
    };
    return labels[estado] || estado;
  }
  
  getEstadoClass(estado: string): string {
    const classes: Record<string, string> = {
      'pendiente': 'warning',
      'en_preparacion': 'info',
      'listo': 'purple',
      'entregado': 'success',
      'cancelado': 'danger'
    };
    return classes[estado] || 'info';
  }
}
