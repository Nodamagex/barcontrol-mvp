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
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiService } from '@core/services/api.service';

@Component({
  selector: 'app-usuarios',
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
    MatSlideToggleModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="usuarios-page">
      <header class="page-header">
        <div>
          <h1>Usuarios</h1>
          <p class="text-secondary">Gestión de trabajadores y roles</p>
        </div>
        
        <button mat-raised-button color="primary" (click)="openNuevoUsuario()">
          <mat-icon>person_add</mat-icon>
          Nuevo Usuario
        </button>
      </header>
      
      @if (loading()) {
        <div class="loading">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else {
        <div class="table-container">
          <table mat-table [dataSource]="usuarios()">
            <ng-container matColumnDef="nombre">
              <th mat-header-cell *matHeaderCellDef>Nombre</th>
              <td mat-cell *matCellDef="let usuario">
                <div class="user-cell">
                  <div class="avatar">{{ usuario.nombre.charAt(0) }}</div>
                  <div>
                    <strong>{{ usuario.nombre }}</strong>
                    <br>
                    <small class="text-muted">{{ usuario.email }}</small>
                  </div>
                </div>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="rol">
              <th mat-header-cell *matHeaderCellDef>Rol</th>
              <td mat-cell *matCellDef="let usuario">
                <span class="badge badge-{{ getRolClass(usuario.rol) }}">
                  {{ usuario.rol | titlecase }}
                </span>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="estado">
              <th mat-header-cell *matHeaderCellDef>Estado</th>
              <td mat-cell *matCellDef="let usuario">
                <mat-slide-toggle [checked]="usuario.activo" 
                                  (change)="toggleActivo(usuario)">
                  {{ usuario.activo ? 'Activo' : 'Inactivo' }}
                </mat-slide-toggle>
              </td>
            </ng-container>
            
            <ng-container matColumnDef="ultimo_acceso">
              <th mat-header-cell *matHeaderCellDef>Último Acceso</th>
              <td mat-cell *matCellDef="let usuario">
                {{ usuario.ultimo_acceso | date:'dd/MM/yyyy HH:mm' }}
              </td>
            </ng-container>
            
            <ng-container matColumnDef="acciones">
              <th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let usuario">
                <button mat-icon-button (click)="openEditUsuario(usuario)">
                  <mat-icon>edit</mat-icon>
                </button>
                <button mat-icon-button (click)="openResetPassword(usuario)">
                  <mat-icon>lock_reset</mat-icon>
                </button>
              </td>
            </ng-container>
            
            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;" [class.inactive]="!row.activo"></tr>
          </table>
        </div>
      }
      
      <!-- Modal Nuevo/Editar Usuario -->
      @if (showUsuarioModal) {
        <div class="modal-overlay" (click)="closeModals()">
          <div class="modal card animate-fade-in" (click)="$event.stopPropagation()">
            <div class="card-header">
              <h3>{{ editingUsuario ? 'Editar Usuario' : 'Nuevo Usuario' }}</h3>
              <button mat-icon-button (click)="closeModals()">
                <mat-icon>close</mat-icon>
              </button>
            </div>
            <div class="card-body">
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Nombre</mat-label>
                <input matInput [(ngModel)]="usuarioForm.nombre" required>
              </mat-form-field>
              
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Email</mat-label>
                <input matInput type="email" [(ngModel)]="usuarioForm.email" required>
              </mat-form-field>
              
              @if (!editingUsuario) {
                <mat-form-field appearance="outline" class="w-full">
                  <mat-label>Contraseña</mat-label>
                  <input matInput type="password" [(ngModel)]="usuarioForm.password" required>
                </mat-form-field>
              }
              
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Teléfono</mat-label>
                <input matInput [(ngModel)]="usuarioForm.telefono">
              </mat-form-field>
              
              <mat-form-field appearance="outline" class="w-full">
                <mat-label>Rol</mat-label>
                <mat-select [(ngModel)]="usuarioForm.rol_id" required>
                  @for (rol of roles(); track rol.id) {
                    <mat-option [value]="rol.id">{{ rol.nombre | titlecase }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              
              <button mat-raised-button color="primary" class="w-full" 
                      (click)="saveUsuario()" [disabled]="!canSaveUsuario()">
                {{ editingUsuario ? 'Guardar Cambios' : 'Crear Usuario' }}
              </button>
            </div>
          </div>
        </div>
      }
      
      <!-- Modal Reset Password -->
      @if (showResetModal && selectedUsuario) {
        <div class="modal-overlay" (click)="closeModals()">
          <div class="modal card animate-fade-in" (click)="$event.stopPropagation()">
            <div class="card-header">
              <h3>Resetear Contraseña</h3>
              <button mat-icon-button (click)="closeModals()">
                <mat-icon>close</mat-icon>
              </button>
            </div>
            <div class="card-body">
              <p>Usuario: <strong>{{ selectedUsuario.nombre }}</strong></p>
              <p class="text-muted">{{ selectedUsuario.email }}</p>
              
              <mat-form-field appearance="outline" class="w-full mt-md">
                <mat-label>Nueva Contraseña</mat-label>
                <input matInput type="password" [(ngModel)]="newPassword">
              </mat-form-field>
              
              <button mat-raised-button color="primary" class="w-full" 
                      (click)="resetPassword()" [disabled]="!newPassword || newPassword.length < 6">
                Resetear Contraseña
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .usuarios-page {
      max-width: 1200px;
      margin: 0 auto;
    }
    
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--spacing-lg);
    }
    
    .loading {
      display: flex;
      justify-content: center;
      padding: var(--spacing-xl);
    }
    
    .user-cell {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
    }
    
    .avatar {
      width: 40px;
      height: 40px;
      background: var(--primary);
      color: white;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      font-size: 1.2rem;
    }
    
    tr.inactive {
      opacity: 0.5;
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
      max-width: 450px;
      margin: var(--spacing-md);
    }
    
    .badge-info { background: rgba(88, 166, 255, 0.15); color: var(--info); }
    .badge-success { background: rgba(63, 185, 80, 0.15); color: var(--success); }
    .badge-warning { background: rgba(210, 153, 34, 0.15); color: var(--warning); }
    .badge-purple { background: rgba(163, 113, 247, 0.15); color: #A371F7; }
    .badge-danger { background: rgba(248, 81, 73, 0.15); color: var(--danger); }
  `]
})
export class UsuariosComponent implements OnInit {
  private api = inject(ApiService);
  private snackBar = inject(MatSnackBar);
  
  usuarios = signal<any[]>([]);
  roles = signal<any[]>([]);
  loading = signal(true);
  
  showUsuarioModal = false;
  showResetModal = false;
  editingUsuario: any = null;
  selectedUsuario: any = null;
  newPassword = '';
  
  usuarioForm = {
    nombre: '',
    email: '',
    password: '',
    telefono: '',
    rol_id: null as number | null
  };
  
  displayedColumns = ['nombre', 'rol', 'estado', 'ultimo_acceso', 'acciones'];
  
  ngOnInit() {
    this.loadUsuarios();
    this.loadRoles();
  }
  
  loadUsuarios() {
    this.loading.set(true);
    this.api.getUsuarios().subscribe({
      next: (response) => {
        if (response.success) {
          this.usuarios.set(response.data || []);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }
  
  loadRoles() {
    this.api.getRoles().subscribe({
      next: (response) => {
        if (response.success) {
          this.roles.set(response.data || []);
        }
      }
    });
  }
  
  openNuevoUsuario() {
    this.editingUsuario = null;
    this.usuarioForm = { nombre: '', email: '', password: '', telefono: '', rol_id: null };
    this.showUsuarioModal = true;
  }
  
  openEditUsuario(usuario: any) {
    this.editingUsuario = usuario;
    this.usuarioForm = {
      nombre: usuario.nombre,
      email: usuario.email,
      password: '',
      telefono: usuario.telefono || '',
      rol_id: usuario.rol_id
    };
    this.showUsuarioModal = true;
  }
  
  openResetPassword(usuario: any) {
    this.selectedUsuario = usuario;
    this.newPassword = '';
    this.showResetModal = true;
  }
  
  closeModals() {
    this.showUsuarioModal = false;
    this.showResetModal = false;
    this.editingUsuario = null;
    this.selectedUsuario = null;
  }
  
  canSaveUsuario(): boolean {
    const { nombre, email, password, rol_id } = this.usuarioForm;
    if (!nombre || !email || !rol_id) return false;
    if (!this.editingUsuario && !password) return false;
    return true;
  }
  
  saveUsuario() {
    if (!this.canSaveUsuario()) return;
    
    if (this.editingUsuario) {
      this.api.updateUsuario(this.editingUsuario.id, {
        nombre: this.usuarioForm.nombre,
        email: this.usuarioForm.email,
        telefono: this.usuarioForm.telefono,
        rol_id: this.usuarioForm.rol_id
      }).subscribe({
        next: (response) => {
          if (response.success) {
            this.snackBar.open('Usuario actualizado', 'OK', { duration: 3000 });
            this.closeModals();
            this.loadUsuarios();
          }
        },
        error: (err) => {
          this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
        }
      });
    } else {
      this.api.createUsuario(this.usuarioForm).subscribe({
        next: (response) => {
          if (response.success) {
            this.snackBar.open('Usuario creado correctamente', 'OK', { duration: 3000 });
            this.closeModals();
            this.loadUsuarios();
          }
        },
        error: (err) => {
          this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
        }
      });
    }
  }
  
  toggleActivo(usuario: any) {
    this.api.toggleActivo(usuario.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open(response.message || 'Estado actualizado', 'OK', { duration: 2000 });
          this.loadUsuarios();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  resetPassword() {
    if (!this.selectedUsuario || !this.newPassword) return;
    
    this.api.resetPassword(this.selectedUsuario.id, this.newPassword).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Contraseña reseteada correctamente', 'OK', { duration: 3000 });
          this.closeModals();
        }
      },
      error: (err) => {
        this.snackBar.open(err.error?.message || 'Error', 'OK', { duration: 3000 });
      }
    });
  }
  
  getRolClass(rol: string): string {
    const classes: Record<string, string> = {
      'administrador': 'danger',
      'cajero': 'warning',
      'mesero': 'info',
      'bartender': 'purple',
      'cocina': 'success'
    };
    return classes[rol] || 'info';
  }
}
