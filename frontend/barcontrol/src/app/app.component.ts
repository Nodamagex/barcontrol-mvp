import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';

import { AuthService } from './core/services/auth.service';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  roles?: string[];
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatListModule,
    MatMenuModule,
    MatBadgeModule
  ],
  template: `
    @if (authService.isLoggedIn()) {
      <mat-sidenav-container class="app-container">
        <!-- Sidebar -->
        <mat-sidenav #sidenav mode="side" [opened]="true" class="sidebar">
          <div class="sidebar-header">
            <div class="logo">
              <span class="logo-icon">🍺</span>
              <span class="logo-text">BarControl</span>
            </div>
          </div>
          
          <mat-nav-list class="nav-list">
            @for (item of getNavItems(); track item.path) {
              <a mat-list-item 
                 [routerLink]="item.path" 
                 routerLinkActive="active"
                 class="nav-item">
                <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
                <span matListItemTitle>{{ item.label }}</span>
              </a>
            }
          </mat-nav-list>
          
          <div class="sidebar-footer">
            <div class="user-info">
              <div class="user-avatar">
                {{ authService.currentUser()?.nombre?.charAt(0) || 'U' }}
              </div>
              <div class="user-details">
                <span class="user-name">{{ authService.currentUser()?.nombre }}</span>
                <span class="user-role">{{ authService.currentUser()?.rol | titlecase }}</span>
              </div>
            </div>
          </div>
        </mat-sidenav>
        
        <!-- Main Content -->
        <mat-sidenav-content class="main-content">
          <!-- Top Bar -->
          <mat-toolbar class="top-bar">
            <button mat-icon-button (click)="sidenav.toggle()" class="menu-btn">
              <mat-icon>menu</mat-icon>
            </button>
            
            <span class="spacer"></span>
            
            <button mat-icon-button [matMenuTriggerFor]="alertMenu" class="alert-btn">
              <mat-icon [matBadge]="alertCount" matBadgeColor="warn" [matBadgeHidden]="alertCount === 0">
                notifications
              </mat-icon>
            </button>
            
            <mat-menu #alertMenu="matMenu" class="alert-menu">
              <div class="menu-header">Notificaciones</div>
              @if (alertCount > 0) {
                <button mat-menu-item>
                  <mat-icon class="text-warning">warning</mat-icon>
                  <span>{{ alertCount }} productos con stock bajo</span>
                </button>
              } @else {
                <div class="menu-empty">No hay notificaciones</div>
              }
            </mat-menu>
            
            <button mat-icon-button [matMenuTriggerFor]="userMenu">
              <mat-icon>account_circle</mat-icon>
            </button>
            
            <mat-menu #userMenu="matMenu">
              <div class="menu-header">{{ authService.currentUser()?.email }}</div>
              <button mat-menu-item routerLink="/perfil">
                <mat-icon>person</mat-icon>
                <span>Mi Perfil</span>
              </button>
              <button mat-menu-item (click)="logout()">
                <mat-icon>logout</mat-icon>
                <span>Cerrar Sesión</span>
              </button>
            </mat-menu>
          </mat-toolbar>
          
          <!-- Page Content -->
          <main class="page-content">
            <router-outlet></router-outlet>
          </main>
        </mat-sidenav-content>
      </mat-sidenav-container>
    } @else {
      <router-outlet></router-outlet>
    }
  `,
  styles: [`
    .app-container {
      height: 100vh;
      background: var(--bg-dark);
    }
    
    .sidebar {
      width: 260px;
      background: var(--bg-card);
      border-right: 1px solid var(--border-color);
      display: flex;
      flex-direction: column;
    }
    
    .sidebar-header {
      padding: var(--spacing-lg);
      border-bottom: 1px solid var(--border-color);
    }
    
    .logo {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
    }
    
    .logo-icon {
      font-size: 2rem;
    }
    
    .logo-text {
      font-size: 1.5rem;
      font-weight: 700;
      background: linear-gradient(135deg, var(--primary), var(--accent));
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    
    .nav-list {
      flex: 1;
      padding: var(--spacing-md) 0;
    }
    
    .nav-item {
      margin: var(--spacing-xs) var(--spacing-sm);
      border-radius: var(--border-radius-sm);
      color: #ffffff !important;
      
      span {
        color: rgba(255, 255, 255, 0.85) !important;
      }
      
      &:hover {
        background: var(--bg-hover);
        
        span {
          color: #ffffff !important;
        }
      }
      
      &.active {
        background: linear-gradient(135deg, var(--primary), var(--primary-dark));
        
        span {
          color: #ffffff !important;
        }
        
        mat-icon {
          color: #ffffff !important;
        }
      }
      
      mat-icon {
        color: rgba(255, 255, 255, 0.6) !important;
        margin-right: var(--spacing-md);
      }
    }
    
    .sidebar-footer {
      padding: var(--spacing-md);
      border-top: 1px solid var(--border-color);
    }
    
    .user-info {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
    }
    
    .user-avatar {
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
    
    .user-details {
      display: flex;
      flex-direction: column;
    }
    
    .user-name {
      font-weight: 500;
      color: var(--text-primary);
    }
    
    .user-role {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    
    .main-content {
      background: var(--bg-dark);
    }
    
    .top-bar {
      background: var(--bg-card);
      border-bottom: 1px solid var(--border-color);
      height: 64px;
      padding: 0 var(--spacing-md);
      color: var(--text-primary);
    }
    
    .menu-btn, .alert-btn {
      color: var(--text-secondary);
      
      &:hover {
        color: var(--text-primary);
      }
    }
    
    .spacer {
      flex: 1;
    }
    
    .page-content {
      padding: var(--spacing-lg);
      min-height: calc(100vh - 64px);
    }
    
    .menu-header {
      padding: var(--spacing-sm) var(--spacing-md);
      font-weight: 600;
      color: var(--text-secondary);
      font-size: 0.75rem;
      text-transform: uppercase;
      border-bottom: 1px solid var(--border-color);
    }
    
    .menu-empty {
      padding: var(--spacing-md);
      color: var(--text-muted);
      text-align: center;
    }
    
    .text-warning {
      color: var(--warning) !important;
    }
    
    ::ng-deep .mat-drawer-inner-container {
      display: flex;
      flex-direction: column;
    }
    
    ::ng-deep .mat-mdc-list-item {
      .mdc-list-item__primary-text {
        color: rgba(255, 255, 255, 0.85) !important;
      }
    }
    
    ::ng-deep .nav-item.active .mdc-list-item__primary-text {
      color: #ffffff !important;
    }
  `]
})
export class AppComponent {
  authService = inject(AuthService);
  private router = inject(Router);
  
  alertCount = 0;
  
  navItems: NavItem[] = [
    { path: '/dashboard', label: 'Dashboard', icon: 'home' },
    { path: '/mesas', label: 'Mesas', icon: 'grid_view' },
    { path: '/pedidos', label: 'Pedidos', icon: 'receipt' },
    { path: '/cocina', label: 'Cocina / Barra', icon: 'restaurant' },
    { path: '/cuentas', label: 'Cuentas', icon: 'payments' },
    { path: '/inventario', label: 'Inventario', icon: 'inventory' },
    { path: '/cierres', label: 'Cierres', icon: 'assessment' },
    { path: '/usuarios', label: 'Usuarios', icon: 'people' }
  ];
  
  getNavItems(): NavItem[] {
    const userRole = this.authService.currentUser()?.rol;
    return this.navItems.filter(item => {
      if (!item.roles) return true;
      return item.roles.includes(userRole || '');
    });
  }
  
  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
