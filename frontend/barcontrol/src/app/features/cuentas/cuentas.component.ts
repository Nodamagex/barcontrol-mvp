import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiService } from '@core/services/api.service';
import { AuthService } from '@core/services/auth.service';

@Component({
  selector: 'app-cuentas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="cuentas-page">
      <header class="page-header">
        <div>
          <h1>Cuentas</h1>
          <p class="text-secondary">Gestión de cuentas y pagos</p>
        </div>
        
        <button mat-raised-button color="primary" (click)="loadCuentas()">
          <mat-icon>refresh</mat-icon>
          Actualizar
        </button>
      </header>
      
      <div class="filters">
        <mat-chip-listbox (change)="filterByEstado($event.value)">
          <mat-chip-option value="">Todas</mat-chip-option>
          <mat-chip-option value="abierta">Abiertas</mat-chip-option>
          <mat-chip-option value="cerrada">Por Cobrar</mat-chip-option>
          <mat-chip-option value="pagada">Pagadas</mat-chip-option>
        </mat-chip-listbox>
      </div>
      
      @if (loading()) {
        <div class="loading">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else {
        <div class="table-container">
          <table mat-table [dataSource]="filteredCuentas()">
            <ng-container matColumnDef="numero">
              <th mat-header-cell *matHeaderCellDef>Cuenta</th>
              <td mat-cell *matCellDef="let cuenta">
                <span class="mono">{{ cuenta.numero_cuenta }}</span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="mesa">
              <th mat-header-cell *matHeaderCellDef>Mesa</th>
              <td mat-cell *matCellDef="let cuenta">
                <strong>{{ cuenta.mesa_numero }}</strong>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="mesero">
              <th mat-header-cell *matHeaderCellDef>Mesero</th>
              <td mat-cell *matCellDef="let cuenta">{{ cuenta.mesero_nombre }}</td>
            </ng-container>
            
            <ng-container matColumnDef="total">
              <th mat-header-cell *matHeaderCellDef>Total</th>
              <td mat-cell *matCellDef="let cuenta">
                <span class="mono total">{{ cuenta.total | currency:'MXN':'symbol-narrow' }}</span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="estado">
              <th mat-header-cell *matHeaderCellDef>Estado</th>
              <td mat-cell *matCellDef="let cuenta">
                <span class="badge badge-{{ getEstadoClass(cuenta.estado) }}">
                  {{ getEstadoLabel(cuenta.estado) }}
                </span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="acciones">
              <th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let cuenta">
                @if (cuenta.estado === 'cerrada' && authService.hasRole(['administrador', 'cajero'])) {
                  <button mat-raised-button color="primary" (click)="openPago(cuenta)">
                    <mat-icon>payment</mat-icon>
                    Cobrar
                  </button>
                }
                @if (cuenta.estado === 'abierta') {
                  <button mat-stroked-button (click)="cerrarCuenta(cuenta)">
                    <mat-icon>receipt</mat-icon>
                    Cerrar
                  </button>
                }
              </td>
            </ng-container>
            
            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
          </table>
        </div>
        
        @if (filteredCuentas().length === 0) {
          <div class="empty-state">
            <mat-icon>payments</mat-icon>
            <p>No hay cuentas con el filtro seleccionado</p>
          </div>
        }
      }
      
      <!-- Modal de Pago -->
      @if (showPagoModal && selectedCuenta) {
        <div class="modal-overlay" (click)="closePagoModal()">
          <div class="modal card animate-fade-in" (click)="$event.stopPropagation()">
            <div class="card-header">
              <h3>Cobrar Cuenta</h3>
              <button mat-icon-button (click)="closePagoModal()">
                <mat-icon>close</mat-icon>
              </button>
            </div>
            <div class="card-body">
              <div class="pago-info">
                <div class="info-row">
                  <span>Mesa:</span>
                  <strong>{{ selectedCuenta.mesa_numero }}</strong>
                </div>
                <div class="info-row">
                  <span>Cuenta:</span>
                  <strong>{{ selectedCuenta.numero_cuenta }}</strong>
                </div>
                <div class="info-row total">
                  <span>Total a cobrar:</span>
                  <strong class="mono">{{ selectedCuenta.total | currency:'MXN':'symbol-narrow' }}</strong>
                </div>
              </div>
              
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Método de Pago</mat-label>
                <mat-select [(ngModel)]="metodoPago">
                  <mat-option value="efectivo">Efectivo</mat-option>
                  <mat-option value="tarjeta">Tarjeta</mat-option>
                  <mat-option value="mixto">Mixto</mat-option>
                </mat-select>
              </mat-form-field>
              
              @if (metodoPago === 'efectivo' || metodoPago === 'mixto') {
                <mat-form-field appearance="outline" class="w-full">
                  <mat-label>Pago en Efectivo</mat-label>
                  <input matInput type="number" [(ngModel)]="pagoEfectivo" min="0" step="0.01">
                  <span matPrefix>$&nbsp;</span>
                </mat-form-field>
              }
              
              @if (metodoPago === 'tarjeta' || metodoPago === 'mixto') {
                <mat-form-field appearance="outline" class="w-full">
                  <mat-label>Pago con Tarjeta</mat-label>
                  <input matInput type="number" [(ngModel)]="pagoTarjeta" min="0" step="0.01">
                  <span matPrefix>$&nbsp;</span>
                </mat-form-field>
              }
              
              @if (cambio > 0) {
                <div class="cambio">
                  <mat-icon>payments</mat-icon>
                  <span>Cambio: <strong class="mono">{{ cambio | currency:'MXN':'symbol-narrow' }}</strong></span>
                </div>
              }
              
              <button mat-raised-button color="primary" class="w-full" 
                      (click)="procesarPago()" [disabled]="!canProcesarPago()">
                <mat-icon>check_circle</mat-icon>
                Procesar Pago
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .cuentas-page {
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
    
    .total {
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--primary);
    }
    
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }
    
    .modal {
      width: 100%;
      max-width: 400px;
      margin: var(--spacing-md);
    }
    
    .pago-info {
      margin-bottom: var(--spacing-lg);
      padding: var(--spacing-md);
      background: var(--bg-elevated);
      border-radius: var(--border-radius-sm);
    }
    
    .info-row {
      display: flex;
      justify-content: space-between;
      padding: var(--spacing-xs) 0;
      
      &.total {
        border-top: 1px solid var(--border-color);
        margin-top: var(--spacing-sm);
        padding-top: var(--spacing-sm);
        font-size: 1.2rem;
      }
    }
    
    .cambio {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      padding: var(--spacing-md);
      background: rgba(63, 185, 80, 0.1);
      border-radius: var(--border-radius-sm);
      margin-bottom: var(--spacing-md);
      color: var(--success);
    }
    
    .badge-success { background: rgba(63, 185, 80, 0.15); color: var(--success); }
    .badge-warning { background: rgba(210, 153, 34, 0.15); color: var(--warning); }
    .badge-info { background: rgba(88, 166, 255, 0.15); color: var(--info); }
    .badge-danger { background: rgba(248, 81, 73, 0.15); color: var(--danger); }
  `]
})
export class CuentasComponent implements OnInit {
  private api = inject(ApiService);
  private snackBar = inject(MatSnackBar);
  authService = inject(AuthService);
  
  cuentas = signal<any[]>([]);
  filteredCuentas = signal<any[]>([]);
  loading = signal(true);
  currentFilter = '';
  
  showPagoModal = false;
  selectedCuenta: any = null;
  metodoPago = 'efectivo';
  pagoEfectivo = 0;
  pagoTarjeta = 0;
  
  displayedColumns = ['numero', 'mesa', 'mesero', 'total', 'estado', 'acciones'];
  
  get cambio(): number {
    if (!this.selectedCuenta) return 0;
    const totalPago = (this.pagoEfectivo || 0) + (this.pagoTarjeta || 0);
    return Math.max(0, totalPago - this.selectedCuenta.total);
  }
  
  ngOnInit() {
    this.loadCuentas();
  }
  
  loadCuentas() {
    this.loading.set(true);
    this.api.getCuentas().subscribe({
      next: (response) => {
        if (response.success) {
          this.cuentas.set(response.data || []);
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
      this.filteredCuentas.set(this.cuentas());
    } else {
      this.filteredCuentas.set(
        this.cuentas().filter(c => c.estado === this.currentFilter)
      );
    }
  }
  
  cerrarCuenta(cuenta: any) {
    this.api.cerrarCuenta(cuenta.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Cuenta cerrada, lista para cobro', 'OK', { duration: 3000 });
          this.loadCuentas();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  openPago(cuenta: any) {
    this.selectedCuenta = cuenta;
    this.metodoPago = 'efectivo';
    this.pagoEfectivo = cuenta.total;
    this.pagoTarjeta = 0;
    this.showPagoModal = true;
  }
  
  closePagoModal() {
    this.showPagoModal = false;
    this.selectedCuenta = null;
  }
  
  canProcesarPago(): boolean {
    if (!this.selectedCuenta) return false;
    const totalPago = (this.pagoEfectivo || 0) + (this.pagoTarjeta || 0);
    return totalPago >= this.selectedCuenta.total;
  }
  
  procesarPago() {
    if (!this.selectedCuenta || !this.canProcesarPago()) return;
    
    const data = {
      metodo_pago: this.metodoPago,
      pago_efectivo: this.pagoEfectivo || 0,
      pago_tarjeta: this.pagoTarjeta || 0
    };
    
    this.api.pagarCuenta(this.selectedCuenta.id, data).subscribe({
      next: (response) => {
        if (response.success) {
          const msg = this.cambio > 0 
            ? `Pago registrado. Cambio: $${this.cambio.toFixed(2)}`
            : 'Pago registrado correctamente';
          this.snackBar.open(msg, 'OK', { duration: 5000 });
          this.closePagoModal();
          this.loadCuentas();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      'abierta': 'Abierta',
      'cerrada': 'Por Cobrar',
      'pagada': 'Pagada',
      'cancelada': 'Cancelada'
    };
    return labels[estado] || estado;
  }
  
  getEstadoClass(estado: string): string {
    const classes: Record<string, string> = {
      'abierta': 'info',
      'cerrada': 'warning',
      'pagada': 'success',
      'cancelada': 'danger'
    };
    return classes[estado] || 'info';
  }
}
