import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, catchError, of } from 'rxjs';
import { environment } from '@env/environment';

export interface User {
  id: number;
  nombre: string;
  email: string;
  rol: string;
  permisos: Record<string, boolean | string[]>;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data?: {
    token: string;
    user: User;
  };
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = environment.apiUrl;
  
  private userSignal = signal<User | null>(null);
  private tokenSignal = signal<string | null>(null);
  
  currentUser = computed(() => this.userSignal());
  token = computed(() => this.tokenSignal());
  isLoggedIn = computed(() => !!this.tokenSignal());
  
  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    this.loadFromStorage();
  }
  
  private loadFromStorage(): void {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        this.tokenSignal.set(token);
        this.userSignal.set(user);
      } catch {
        this.clearStorage();
      }
    }
  }
  
  private saveToStorage(token: string, user: User): void {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    this.tokenSignal.set(token);
    this.userSignal.set(user);
  }
  
  private clearStorage(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.tokenSignal.set(null);
    this.userSignal.set(null);
  }
  
  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/login`, { email, password })
      .pipe(
        tap(response => {
          if (response.success && response.data) {
            this.saveToStorage(response.data.token, response.data.user);
          }
        })
      );
  }
  
  logout(): void {
    this.http.post(`${this.apiUrl}/auth/logout`, {}).pipe(
      catchError(() => of(null))
    ).subscribe(() => {
      this.clearStorage();
      this.router.navigate(['/login']);
    });
  }
  
  getProfile(): Observable<any> {
    return this.http.get(`${this.apiUrl}/auth/profile`);
  }
  
  changePassword(currentPassword: string, newPassword: string): Observable<any> {
    return this.http.put(`${this.apiUrl}/auth/change-password`, {
      currentPassword,
      newPassword
    });
  }
  
  hasRole(roles: string | string[]): boolean {
    const userRole = this.currentUser()?.rol;
    if (!userRole) return false;
    
    if (Array.isArray(roles)) {
      return roles.includes(userRole);
    }
    return userRole === roles;
  }
  
  hasPermission(permission: string): boolean {
    const user = this.currentUser();
    if (!user) return false;
    
    // Admin tiene todos los permisos
    if (user.rol === 'administrador' || user.permisos['all']) {
      return true;
    }
    
    return !!user.permisos[permission];
  }
}
