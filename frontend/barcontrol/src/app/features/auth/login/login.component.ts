import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AuthService } from '@core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="login-container">
      <div class="login-bg">
        <div class="bg-pattern"></div>
      </div>
      
      <div class="login-card animate-fade-in">
        <div class="login-header">
          <div class="logo">
            <span class="logo-icon">🍺</span>
            <h1>BarControl</h1>
          </div>
          <p class="subtitle">Sistema de Gestión Integral</p>
        </div>
        
        <form (ngSubmit)="onSubmit()" class="login-form">
          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Correo Electrónico</mat-label>
            <input matInput 
                   type="email" 
                   [(ngModel)]="email" 
                   name="email"
                   placeholder="usuario@barcontrol.com"
                   required>
            <mat-icon matPrefix>email</mat-icon>
          </mat-form-field>
          
          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Contraseña</mat-label>
            <input matInput 
                   [type]="hidePassword() ? 'password' : 'text'" 
                   [(ngModel)]="password"
                   name="password"
                   placeholder="••••••••"
                   required>
            <mat-icon matPrefix>lock</mat-icon>
            <button mat-icon-button matSuffix type="button" 
                    (click)="hidePassword.set(!hidePassword())">
              <mat-icon>{{ hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
          </mat-form-field>
          
          @if (error()) {
            <div class="error-message">
              <mat-icon>error</mat-icon>
              {{ error() }}
            </div>
          }
          
          <button mat-raised-button 
                  color="primary" 
                  type="submit" 
                  class="login-btn"
                  [disabled]="loading()">
            @if (loading()) {
              <mat-spinner diameter="20"></mat-spinner>
            } @else {
              <mat-icon>login</mat-icon>
              Iniciar Sesión
            }
          </button>
        </form>
        
        <div class="login-footer">
          <p>¿Olvidaste tu contraseña? Contacta al administrador</p>
        </div>
      </div>
      
      <div class="login-info hide-mobile">
        <h2>Bienvenido a BarControl</h2>
        <ul class="features">
          <li><mat-icon>table_restaurant</mat-icon> Gestión de Mesas</li>
          <li><mat-icon>receipt_long</mat-icon> Control de Pedidos</li>
          <li><mat-icon>inventory_2</mat-icon> Inventario en Tiempo Real</li>
          <li><mat-icon>summarize</mat-icon> Cierres y Reportes</li>
        </ul>
      </div>
    </div>
  `,
  styles: [`
    .login-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--spacing-lg);
      position: relative;
      overflow: hidden;
    }
    
    .login-bg {
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, var(--bg-dark) 0%, #1a1f2e 50%, var(--secondary) 100%);
    }
    
    .bg-pattern {
      position: absolute;
      inset: 0;
      background-image: 
        radial-gradient(circle at 25% 25%, rgba(255, 107, 53, 0.1) 0%, transparent 50%),
        radial-gradient(circle at 75% 75%, rgba(0, 217, 196, 0.08) 0%, transparent 50%);
    }
    
    .login-card {
      position: relative;
      width: 100%;
      max-width: 420px;
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius-lg);
      padding: var(--spacing-xl);
      box-shadow: var(--shadow-lg);
    }
    
    .login-header {
      text-align: center;
      margin-bottom: var(--spacing-xl);
    }
    
    .logo {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-sm);
      margin-bottom: var(--spacing-sm);
    }
    
    .logo-icon {
      font-size: 3rem;
    }
    
    .logo h1 {
      font-size: 2rem;
      font-weight: 700;
      background: linear-gradient(135deg, var(--primary), var(--accent));
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    
    .subtitle {
      color: var(--text-secondary);
      font-size: 0.875rem;
    }
    
    .login-form {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-md);
    }
    
    .login-btn {
      height: 48px;
      font-size: 1rem;
      margin-top: var(--spacing-sm);
      background: linear-gradient(135deg, var(--primary), var(--primary-dark)) !important;
      
      mat-icon {
        margin-right: var(--spacing-sm);
      }
    }
    
    .error-message {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      padding: var(--spacing-sm) var(--spacing-md);
      background: rgba(248, 81, 73, 0.1);
      border: 1px solid var(--danger);
      border-radius: var(--border-radius-sm);
      color: var(--danger);
      font-size: 0.875rem;
      
      mat-icon {
        font-size: 1.25rem;
        width: 20px;
        height: 20px;
      }
    }
    
    .login-footer {
      margin-top: var(--spacing-lg);
      text-align: center;
      
      p {
        color: var(--text-muted);
        font-size: 0.75rem;
      }
    }
    
    .login-info {
      position: relative;
      margin-left: var(--spacing-xl);
      padding: var(--spacing-xl);
      max-width: 400px;
      
      h2 {
        font-size: 1.75rem;
        margin-bottom: var(--spacing-lg);
        color: var(--text-primary);
      }
      
      .features {
        list-style: none;
        
        li {
          display: flex;
          align-items: center;
          gap: var(--spacing-md);
          padding: var(--spacing-sm) 0;
          color: var(--text-secondary);
          font-size: 1rem;
          
          mat-icon {
            color: var(--primary);
          }
        }
      }
    }
    
    ::ng-deep {
      .mat-mdc-form-field {
        --mdc-outlined-text-field-container-shape: 8px;
        --mdc-outlined-text-field-outline-color: var(--border-color);
        --mdc-outlined-text-field-focus-outline-color: var(--primary);
        --mdc-outlined-text-field-label-text-color: var(--text-secondary);
        --mdc-outlined-text-field-input-text-color: var(--text-primary);
        --mdc-outlined-text-field-caret-color: var(--primary);
      }
      
      .mat-mdc-form-field-icon-prefix, .mat-mdc-form-field-icon-suffix {
        color: var(--text-muted);
      }
    }
    
    @media (max-width: 768px) {
      .login-container {
        padding: var(--spacing-md);
      }
      
      .login-card {
        padding: var(--spacing-lg);
      }
    }
  `]
})
export class LoginComponent {
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  
  email = '';
  password = '';
  
  hidePassword = signal(true);
  loading = signal(false);
  error = signal<string | null>(null);
  
  onSubmit() {
    if (!this.email || !this.password) {
      this.error.set('Ingresa tu correo y contraseña');
      return;
    }
    
    this.loading.set(true);
    this.error.set(null);
    
    this.authService.login(this.email, this.password).subscribe({
      next: (response) => {
        if (response.success) {
          const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
          this.router.navigateByUrl(returnUrl);
        } else {
          this.error.set(response.message || 'Error al iniciar sesión');
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.message || 'Error de conexión');
        this.loading.set(false);
      }
    });
  }
}
