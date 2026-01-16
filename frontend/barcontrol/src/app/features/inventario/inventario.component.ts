import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';

import { ApiService } from '@core/services/api.service';

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatChipsModule
  ],
  template: `
    <div class="inventario-page">
      <header class="page-header">
        <div>
          <h1>Inventario</h1>
          <p class="text-secondary">Gestión de productos y stock</p>
        </div>
        
        <div class="header-actions">
          @if (alertas().length > 0) {
            <button mat-stroked-button color="warn" (click)="showAlertas = !showAlertas">
              <mat-icon>warning</mat-icon>
              {{ alertas().length }} Alertas
            </button>
          }
          <button mat-raised-button color="primary" (click)="loadData()">
            <mat-icon>refresh</mat-icon>
            Actualizar
          </button>
        </div>
      </header>
      
      <!-- Alertas de Stock -->
      @if (showAlertas && alertas().length > 0) {
        <div class="alertas-panel card animate-fade-in">
          <div class="card-header">
            <h3><mat-icon>warning</mat-icon> Productos con Stock Bajo</h3>
            <button mat-icon-button (click)="showAlertas = false">
              <mat-icon>close</mat-icon>
            </button>
          </div>
          <div class="card-body">
            <div class="alertas-grid">
              @for (alerta of alertas(); track alerta.id) {
                <div class="alerta-item">
                  <div class="alerta-info">
                    <strong>{{ alerta.nombre }}</strong>
                    <span class="codigo">{{ alerta.codigo }}</span>
                  </div>
                  <div class="alerta-stock">
                    <span class="actual">{{ alerta.stock_actual }} {{ alerta.unidad_medida }}</span>
                    <span class="minimo">Mín: {{ alerta.stock_minimo }}</span>
                  </div>
                  <button mat-raised-button color="primary" (click)="openEntrada(alerta)">
                    <mat-icon>add</mat-icon>
                    Reponer
                  </button>
                </div>
              }
            </div>
          </div>
        </div>
      }
      
      <!-- Filtros -->
      <div class="filters">
        <mat-form-field appearance="outline">
          <mat-label>Buscar producto</mat-label>
          <input matInput [(ngModel)]="searchTerm" placeholder="Nombre o código">
          <mat-icon matPrefix>search</mat-icon>
        </mat-form-field>
        
        <mat-form-field appearance="outline">
          <mat-label>Categoría</mat-label>
          <mat-select [(ngModel)]="selectedCategoria" (selectionChange)="applyFilters()">
            <mat-option value="">Todas</mat-option>
            @for (cat of categorias(); track cat.id) {
              <mat-option [value]="cat.id">{{ cat.nombre }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        
        <mat-chip-listbox (change)="filterStockBajo($event.value)">
          <mat-chip-option value="false">Todos</mat-chip-option>
          <mat-chip-option value="true">Stock Bajo</mat-chip-option>
        </mat-chip-listbox>
      </div>
      
      @if (loading()) {
        <div class="loading">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else {
        <div class="table-container">
          <table mat-table [dataSource]="filteredProductos()">
            <ng-container matColumnDef="codigo">
              <th mat-header-cell *matHeaderCellDef>Código</th>
              <td mat-cell *matCellDef="let producto">
                <span class="mono">{{ producto.codigo }}</span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="nombre">
              <th mat-header-cell *matHeaderCellDef>Producto</th>
              <td mat-cell *matCellDef="let producto">
                <strong>{{ producto.nombre }}</strong>
                <br>
                <small class="text-muted">{{ producto.categoria }}</small>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="precio">
              <th mat-header-cell *matHeaderCellDef>Precio</th>
              <td mat-cell *matCellDef="let producto">
                <span class="mono">{{ producto.precio | currency:'MXN':'symbol-narrow' }}</span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="stock">
              <th mat-header-cell *matHeaderCellDef>Stock</th>
              <td mat-cell *matCellDef="let producto">
                <div class="stock-cell" [class.bajo]="producto.stock_bajo">
                  <span class="stock-actual mono">{{ producto.stock_actual }}</span>
                  <span class="stock-unidad">{{ producto.unidad_medida }}</span>
                  @if (producto.stock_bajo) {
                    <mat-icon class="warning-icon">warning</mat-icon>
                  }
                </div>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="destino">
              <th mat-header-cell *matHeaderCellDef>Preparación</th>
              <td mat-cell *matCellDef="let producto">
                <span class="badge badge-{{ producto.preparacion_en === 'cocina' ? 'warning' : producto.preparacion_en === 'barra' ? 'info' : 'success' }}">
                  {{ producto.preparacion_en | titlecase }}
                </span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="acciones">
              <th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let producto">
                <button mat-icon-button (click)="openEntrada(producto)" matTooltip="Entrada">
                  <mat-icon>add_circle</mat-icon>
                </button>
                <button mat-icon-button (click)="openAjuste(producto)" matTooltip="Ajustar">
                  <mat-icon>tune</mat-icon>
                </button>
              </td>
            </ng-container>
            
            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;" [class.stock-bajo]="row.stock_bajo"></tr>
          </table>
        </div>
      }
      
      <!-- Modal de Entrada -->
      @if (showEntradaModal) {
        <div class="modal-overlay" (click)="closeModals()">
          <div class="modal card animate-fade-in" (click)="$event.stopPropagation()">
            <div class="card-header">
              <h3>Registrar Entrada</h3>
              <button mat-icon-button (click)="closeModals()">
                <mat-icon>close</mat-icon>
              </button>
            </div>
            <div class="card-body">
              <p><strong>{{ selectedProducto?.nombre }}</strong></p>
              <p class="text-muted">Stock actual: {{ selectedProducto?.stock_actual }} {{ selectedProducto?.unidad_medida }}</p>
              
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Cantidad a agregar</mat-label>
                <input matInput type="number" [(ngModel)]="entradaCantidad" min="0.01" step="0.01">
              </mat-form-field>
              
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Motivo (opcional)</mat-label>
                <input matInput [(ngModel)]="entradaMotivo" placeholder="Reposición de stock">
              </mat-form-field>
              
              <button mat-raised-button color="primary" class="w-full" 
                      (click)="registrarEntrada()" [disabled]="!entradaCantidad">
                Registrar Entrada
              </button>
            </div>
          </div>
        </div>
      }
      
      <!-- Modal de Ajuste -->
      @if (showAjusteModal) {
        <div class="modal-overlay" (click)="closeModals()">
          <div class="modal card animate-fade-in" (click)="$event.stopPropagation()">
            <div class="card-header">
              <h3>Ajustar Stock</h3>
              <button mat-icon-button (click)="closeModals()">
                <mat-icon>close</mat-icon>
              </button>
            </div>
            <div class="card-body">
              <p><strong>{{ selectedProducto?.nombre }}</strong></p>
              <p class="text-muted">Stock actual: {{ selectedProducto?.stock_actual }} {{ selectedProducto?.unidad_medida }}</p>
              
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Nuevo stock</mat-label>
                <input matInput type="number" [(ngModel)]="ajusteStock" min="0" step="0.01">
              </mat-form-field>
              
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Motivo</mat-label>
                <input matInput [(ngModel)]="ajusteMotivo" placeholder="Ajuste por inventario">
              </mat-form-field>
              
              <button mat-raised-button color="primary" class="w-full" 
                      (click)="registrarAjuste()" [disabled]="ajusteStock === null">
                Registrar Ajuste
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .inventario-page {
      max-width: 1400px;
      margin: 0 auto;
    }
    
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--spacing-lg);
      flex-wrap: wrap;
      gap: var(--spacing-md);
    }
    
    .header-actions {
      display: flex;
      gap: var(--spacing-sm);
    }
    
    .alertas-panel {
      margin-bottom: var(--spacing-lg);
      border-color: var(--warning);
    }
    
    .alertas-panel .card-header h3 {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      color: var(--warning);
    }
    
    .alertas-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: var(--spacing-md);
    }
    
    .alerta-item {
      display: flex;
      align-items: center;
      gap: var(--spacing-md);
      padding: var(--spacing-sm);
      background: var(--bg-elevated);
      border-radius: var(--border-radius-sm);
    }
    
    .alerta-info {
      flex: 1;
      display: flex;
      flex-direction: column;
      
      .codigo {
        font-size: 0.75rem;
        color: var(--text-muted);
      }
    }
    
    .alerta-stock {
      text-align: right;
      
      .actual {
        display: block;
        font-weight: 600;
        color: var(--danger);
      }
      
      .minimo {
        font-size: 0.75rem;
        color: var(--text-muted);
      }
    }
    
    .filters {
      display: flex;
      gap: var(--spacing-md);
      margin-bottom: var(--spacing-md);
      flex-wrap: wrap;
      align-items: center;
    }
    
    .loading {
      display: flex;
      justify-content: center;
      padding: var(--spacing-xl);
    }
    
    .stock-cell {
      display: flex;
      align-items: center;
      gap: var(--spacing-xs);
      
      &.bajo {
        color: var(--danger);
      }
    }
    
    .stock-actual {
      font-size: 1.1rem;
      font-weight: 600;
    }
    
    .stock-unidad {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    
    .warning-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: var(--warning);
    }
    
    tr.stock-bajo {
      background: rgba(248, 81, 73, 0.05);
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
    
    .badge-success { background: rgba(63, 185, 80, 0.15); color: var(--success); }
    .badge-warning { background: rgba(210, 153, 34, 0.15); color: var(--warning); }
    .badge-info { background: rgba(88, 166, 255, 0.15); color: var(--info); }
  `]
})
export class InventarioComponent implements OnInit {
  private api = inject(ApiService);
  private snackBar = inject(MatSnackBar);
  
  productos = signal<any[]>([]);
  filteredProductos = signal<any[]>([]);
  categorias = signal<any[]>([]);
  alertas = signal<any[]>([]);
  loading = signal(true);
  
  searchTerm = '';
  selectedCategoria = '';
  stockBajoFilter = false;
  showAlertas = false;
  
  showEntradaModal = false;
  showAjusteModal = false;
  selectedProducto: any = null;
  entradaCantidad: number | null = null;
  entradaMotivo = '';
  ajusteStock: number | null = null;
  ajusteMotivo = '';
  
  displayedColumns = ['codigo', 'nombre', 'precio', 'stock', 'destino', 'acciones'];
  
  ngOnInit() {
    this.loadData();
  }
  
  loadData() {
    this.loading.set(true);
    
    this.api.getInventario().subscribe({
      next: (response) => {
        if (response.success) {
          this.productos.set(response.data || []);
          this.applyFilters();
        }
        this.loading.set(false);
      }
    });
    
    this.api.getCategorias().subscribe({
      next: (response) => {
        if (response.success) {
          this.categorias.set(response.data || []);
        }
      }
    });
    
    this.api.getAlertasStock().subscribe({
      next: (response) => {
        if (response.success) {
          this.alertas.set(response.data || []);
        }
      }
    });
  }
  
  applyFilters() {
    let filtered = this.productos();
    
    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(p => 
        p.nombre.toLowerCase().includes(term) || 
        p.codigo?.toLowerCase().includes(term)
      );
    }
    
    if (this.selectedCategoria) {
      filtered = filtered.filter(p => p.categoria_id == this.selectedCategoria);
    }
    
    if (this.stockBajoFilter) {
      filtered = filtered.filter(p => p.stock_bajo);
    }
    
    this.filteredProductos.set(filtered);
  }
  
  filterStockBajo(value: string) {
    this.stockBajoFilter = value === 'true';
    this.applyFilters();
  }
  
  openEntrada(producto: any) {
    this.selectedProducto = producto;
    this.entradaCantidad = null;
    this.entradaMotivo = '';
    this.showEntradaModal = true;
  }
  
  openAjuste(producto: any) {
    this.selectedProducto = producto;
    this.ajusteStock = producto.stock_actual;
    this.ajusteMotivo = '';
    this.showAjusteModal = true;
  }
  
  closeModals() {
    this.showEntradaModal = false;
    this.showAjusteModal = false;
    this.selectedProducto = null;
  }
  
  registrarEntrada() {
    if (!this.selectedProducto || !this.entradaCantidad) return;
    
    this.api.registrarEntrada(this.selectedProducto.id, this.entradaCantidad, this.entradaMotivo).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Entrada registrada correctamente', 'OK', { duration: 3000 });
          this.closeModals();
          this.loadData();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  registrarAjuste() {
    if (!this.selectedProducto || this.ajusteStock === null) return;
    
    this.api.registrarAjuste(this.selectedProducto.id, this.ajusteStock, this.ajusteMotivo).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Ajuste registrado correctamente', 'OK', { duration: 3000 });
          this.closeModals();
          this.loadData();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
}
