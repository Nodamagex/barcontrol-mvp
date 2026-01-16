import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiService } from '@core/services/api.service';

@Component({
  selector: 'app-cierres',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="cierres-page">
      <header class="page-header">
        <div>
          <h1>Cierres</h1>
          <p class="text-secondary">Cierres de caja e inventario</p>
        </div>
      </header>
      
      <mat-tab-group>
        <!-- Cierre de Caja -->
        <mat-tab label="Cierre de Caja">
          <ng-template matTabContent>
            <div class="tab-content">
              <!-- Resumen del día -->
              @if (resumen()) {
                <div class="resumen-grid">
                  <div class="card stat-card">
                    <div class="stat-header">
                      <mat-icon>attach_money</mat-icon>
                      <span>Total Ventas</span>
                    </div>
                    <span class="stat-value mono">{{ resumen()?.ventas?.total_ventas | currency:'MXN':'symbol-narrow' }}</span>
                    <span class="stat-detail">{{ resumen()?.ventas?.total_cuentas }} cuentas</span>
                  </div>
                  
                  <div class="card stat-card">
                    <div class="stat-header">
                      <mat-icon>payments</mat-icon>
                      <span>Efectivo</span>
                    </div>
                    <span class="stat-value mono">{{ resumen()?.ventas?.total_efectivo | currency:'MXN':'symbol-narrow' }}</span>
                  </div>
                  
                  <div class="card stat-card">
                    <div class="stat-header">
                      <mat-icon>credit_card</mat-icon>
                      <span>Tarjeta</span>
                    </div>
                    <span class="stat-value mono">{{ resumen()?.ventas?.total_tarjeta | currency:'MXN':'symbol-narrow' }}</span>
                  </div>
                  
                  <div class="card stat-card">
                    <div class="stat-header">
                      <mat-icon>receipt_long</mat-icon>
                      <span>Pedidos</span>
                    </div>
                    <span class="stat-value mono">{{ resumen()?.pedidos?.total }}</span>
                  </div>
                </div>
                
                @if ((resumen()?.cuentas_abiertas?.total || 0) > 0) {
                  <div class="alerta card">
                    <mat-icon>warning</mat-icon>
                    <span>Hay {{ resumen()?.cuentas_abiertas?.total }} cuenta(s) abierta(s). Cierra todas las cuentas antes del cierre de caja.</span>
                  </div>
                }
              }
              
              <!-- Formulario de cierre -->
              <div class="card">
                <div class="card-header">
                  <h3>Realizar Cierre de Caja</h3>
                </div>
                <div class="card-body">
                  <div class="form-grid">
                    <mat-form-field appearance="outline">
                      <mat-label>Turno</mat-label>
                      <mat-select [(ngModel)]="cierreTurno">
                        <mat-option value="matutino">Matutino</mat-option>
                        <mat-option value="vespertino">Vespertino</mat-option>
                        <mat-option value="nocturno">Nocturno</mat-option>
                        <mat-option value="completo">Completo</mat-option>
                      </mat-select>
                    </mat-form-field>
                    
                    <mat-form-field appearance="outline">
                      <mat-label>Efectivo en Caja (contado)</mat-label>
                      <input matInput type="number" [(ngModel)]="efectivoCaja" min="0" step="0.01">
                      <span matPrefix>$&nbsp;</span>
                    </mat-form-field>
                  </div>
                  
                  @if (efectivoCaja !== null && resumen()) {
                    <div class="diferencia" [class.positiva]="diferenciaCaja > 0" [class.negativa]="diferenciaCaja < 0">
                      <span>Diferencia:</span>
                      <span class="mono">{{ diferenciaCaja | currency:'MXN':'symbol-narrow' }}</span>
                      @if (diferenciaCaja === 0) {
                        <mat-icon class="success">check_circle</mat-icon>
                        <span class="text-success">Cuadrado</span>
                      } @else if (diferenciaCaja > 0) {
                        <mat-icon class="warning">arrow_upward</mat-icon>
                        <span class="text-warning">Sobrante</span>
                      } @else {
                        <mat-icon class="danger">arrow_downward</mat-icon>
                        <span class="text-danger">Faltante</span>
                      }
                    </div>
                  }
                  
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Notas (opcional)</mat-label>
                    <textarea matInput [(ngModel)]="cierreNotas" rows="2"></textarea>
                  </mat-form-field>
                  
                  <button mat-raised-button color="primary" class="w-full" 
                          (click)="realizarCierreCaja()" 
                          [disabled]="efectivoCaja === null || (resumen()?.cuentas_abiertas?.total || 0) > 0">
                    <mat-icon>lock</mat-icon>
                    Realizar Cierre de Caja
                  </button>
                </div>
              </div>
            </div>
          </ng-template>
        </mat-tab>
        
        <!-- Historial -->
        <mat-tab label="Historial de Cierres">
          <ng-template matTabContent>
            <div class="tab-content">
              @if (loadingCierres()) {
                <div class="loading">
                  <mat-spinner diameter="40"></mat-spinner>
                </div>
              } @else {
                <div class="cierres-list">
                  @for (cierre of cierres(); track cierre.id) {
                    <div class="card cierre-card">
                      <div class="cierre-header">
                        <div class="cierre-fecha">
                          <mat-icon>{{ cierre.tipo === 'caja' ? 'payments' : 'inventory' }}</mat-icon>
                          <div>
                            <strong>{{ cierre.tipo | titlecase }}</strong>
                            <span class="fecha">{{ cierre.fecha | date:'dd/MM/yyyy' }}</span>
                          </div>
                        </div>
                        <span class="badge badge-{{ cierre.estado === 'revisado' ? 'success' : 'info' }}">
                          {{ cierre.estado | titlecase }}
                        </span>
                      </div>
                      
                      @if (cierre.tipo === 'caja') {
                        <div class="cierre-body">
                          <div class="cierre-stat">
                            <span>Total Ventas</span>
                            <span class="mono">{{ cierre.total_ventas | currency:'MXN':'symbol-narrow' }}</span>
                          </div>
                          <div class="cierre-stat">
                            <span>Efectivo</span>
                            <span class="mono">{{ cierre.total_efectivo | currency:'MXN':'symbol-narrow' }}</span>
                          </div>
                          <div class="cierre-stat">
                            <span>Tarjeta</span>
                            <span class="mono">{{ cierre.total_tarjeta | currency:'MXN':'symbol-narrow' }}</span>
                          </div>
                          <div class="cierre-stat" [class.danger]="cierre.diferencia !== 0">
                            <span>Diferencia</span>
                            <span class="mono">{{ cierre.diferencia | currency:'MXN':'symbol-narrow' }}</span>
                          </div>
                        </div>
                      }
                      
                      <div class="cierre-footer">
                        <span class="text-muted">Por: {{ cierre.usuario_nombre }}</span>
                      </div>
                    </div>
                  }
                  
                  @if (cierres().length === 0) {
                    <div class="empty-state">
                      <mat-icon>assessment</mat-icon>
                      <p>No hay cierres registrados</p>
                    </div>
                  }
                </div>
              }
            </div>
          </ng-template>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
  styles: [`
    .cierres-page {
      max-width: 1200px;
      margin: 0 auto;
    }
    
    .page-header {
      margin-bottom: var(--spacing-lg);
    }
    
    .tab-content {
      padding: var(--spacing-lg) 0;
    }
    
    .resumen-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: var(--spacing-md);
      margin-bottom: var(--spacing-lg);
    }
    
    .stat-card {
      padding: var(--spacing-md);
    }
    
    .stat-header {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      color: var(--text-secondary);
      font-size: 0.875rem;
      margin-bottom: var(--spacing-sm);
    }
    
    .stat-value {
      display: block;
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--text-primary);
    }
    
    .stat-detail {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    
    .alerta {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      padding: var(--spacing-md);
      background: rgba(248, 81, 73, 0.1);
      border-color: var(--danger);
      color: var(--danger);
      margin-bottom: var(--spacing-lg);
    }
    
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: var(--spacing-md);
      margin-bottom: var(--spacing-md);
    }
    
    .diferencia {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      padding: var(--spacing-md);
      background: var(--bg-elevated);
      border-radius: var(--border-radius-sm);
      margin-bottom: var(--spacing-md);
      
      &.positiva {
        background: rgba(210, 153, 34, 0.1);
      }
      
      &.negativa {
        background: rgba(248, 81, 73, 0.1);
      }
      
      .mono {
        font-size: 1.25rem;
        font-weight: 600;
      }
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
    
    .cierres-list {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-md);
    }
    
    .cierre-card {
      padding: var(--spacing-md);
    }
    
    .cierre-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--spacing-md);
    }
    
    .cierre-fecha {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      
      .fecha {
        display: block;
        font-size: 0.75rem;
        color: var(--text-muted);
      }
    }
    
    .cierre-body {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: var(--spacing-md);
      padding: var(--spacing-md);
      background: var(--bg-elevated);
      border-radius: var(--border-radius-sm);
    }
    
    .cierre-stat {
      display: flex;
      flex-direction: column;
      font-size: 0.875rem;
      
      &.danger .mono {
        color: var(--danger);
      }
      
      .mono {
        font-weight: 600;
      }
    }
    
    .cierre-footer {
      margin-top: var(--spacing-md);
      padding-top: var(--spacing-sm);
      border-top: 1px solid var(--border-color);
    }
    
    .text-success { color: var(--success); }
    .text-warning { color: var(--warning); }
    .text-danger { color: var(--danger); }
    
    .success { color: var(--success); }
    .warning { color: var(--warning); }
    .danger { color: var(--danger); }
    
    .badge-success { background: rgba(63, 185, 80, 0.15); color: var(--success); }
    .badge-info { background: rgba(88, 166, 255, 0.15); color: var(--info); }
  `]
})
export class CierresComponent implements OnInit {
  private api = inject(ApiService);
  private snackBar = inject(MatSnackBar);
  
  resumen = signal<any>(null);
  cierres = signal<any[]>([]);
  loadingCierres = signal(false);
  
  cierreTurno = 'completo';
  efectivoCaja: number | null = null;
  cierreNotas = '';
  
  get diferenciaCaja(): number {
    if (this.efectivoCaja === null || !this.resumen()) return 0;
    return this.efectivoCaja - (this.resumen()?.ventas?.total_efectivo || 0);
  }
  
  ngOnInit() {
    this.loadResumen();
    this.loadCierres();
  }
  
  loadResumen() {
    this.api.getResumenDia().subscribe({
      next: (response) => {
        if (response.success) {
          this.resumen.set(response.data);
        }
      }
    });
  }
  
  loadCierres() {
    this.loadingCierres.set(true);
    this.api.getCierres().subscribe({
      next: (response) => {
        if (response.success) {
          this.cierres.set(response.data || []);
        }
        this.loadingCierres.set(false);
      },
      error: () => {
        this.loadingCierres.set(false);
      }
    });
  }
  
  realizarCierreCaja() {
    if (this.efectivoCaja === null) return;
    
    if (!confirm('¿Estás seguro de realizar el cierre de caja? Esta acción no se puede deshacer.')) {
      return;
    }
    
    this.api.crearCierreCaja(this.efectivoCaja, this.cierreTurno, this.cierreNotas).subscribe({
      next: (response) => {
        if (response.success) {
          const msg = response.data?.diferencia === 0 
            ? '¡Cierre de caja exitoso! La caja cuadra perfectamente.'
            : `Cierre registrado. Diferencia: $${response.data?.diferencia?.toFixed(2)}`;
          this.snackBar.open(msg, 'OK', { duration: 5000 });
          this.loadCierres();
          this.efectivoCaja = null;
          this.cierreNotas = '';
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error al realizar cierre', 'OK', { duration: 5000 });
      }
    });
  }
}
