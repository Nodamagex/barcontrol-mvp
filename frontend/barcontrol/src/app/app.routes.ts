import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component')
      .then(m => m.LoginComponent)
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component')
      .then(m => m.DashboardComponent),
    canActivate: [authGuard]
  },
  {
    path: 'mesas',
    loadComponent: () => import('./features/mesas/mesas.component')
      .then(m => m.MesasComponent),
    canActivate: [authGuard]
  },
  {
    path: 'mesas/:id',
    loadComponent: () => import('./features/mesas/mesa-detalle/mesa-detalle.component')
      .then(m => m.MesaDetalleComponent),
    canActivate: [authGuard]
  },
  {
    path: 'pedidos',
    loadComponent: () => import('./features/pedidos/pedidos.component')
      .then(m => m.PedidosComponent),
    canActivate: [authGuard]
  },
  {
    path: 'cocina',
    loadComponent: () => import('./features/cocina/cocina.component')
      .then(m => m.CocinaComponent),
    canActivate: [authGuard],
    data: { roles: ['administrador', 'cocina', 'bartender'] }
  },
  {
    path: 'inventario',
    loadComponent: () => import('./features/inventario/inventario.component')
      .then(m => m.InventarioComponent),
    canActivate: [authGuard],
    data: { roles: ['administrador', 'cajero'] }
  },
  {
    path: 'cuentas',
    loadComponent: () => import('./features/cuentas/cuentas.component')
      .then(m => m.CuentasComponent),
    canActivate: [authGuard],
    data: { roles: ['administrador', 'cajero', 'mesero'] }
  },
  {
    path: 'cierres',
    loadComponent: () => import('./features/cierres/cierres.component')
      .then(m => m.CierresComponent),
    canActivate: [authGuard],
    data: { roles: ['administrador', 'cajero'] }
  },
  {
    path: 'usuarios',
    loadComponent: () => import('./features/usuarios/usuarios.component')
      .then(m => m.UsuariosComponent),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador'] }
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
