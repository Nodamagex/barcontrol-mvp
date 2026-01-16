import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  count?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl = environment.apiUrl;
  
  constructor(private http: HttpClient) {}
  
  // ============================================
  // MESAS
  // ============================================
  
  getMesas(params?: Record<string, string>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/mesas`, {
      params: params ? new HttpParams({ fromObject: params }) : undefined
    });
  }
  
  getMesa(id: number): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.baseUrl}/mesas/${id}`);
  }
  
  createMesa(data: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/mesas`, data);
  }
  
  updateMesa(id: number, data: any): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.baseUrl}/mesas/${id}`, data);
  }
  
  cambiarEstadoMesa(id: number, estado: string): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.baseUrl}/mesas/${id}/estado`, { estado });
  }
  
  liberarMesa(id: number): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.baseUrl}/mesas/${id}/liberar`, {});
  }
  
  // ============================================
  // PEDIDOS
  // ============================================
  
  getPedidos(params?: Record<string, string>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/pedidos`, {
      params: params ? new HttpParams({ fromObject: params }) : undefined
    });
  }
  
  getPedidosPendientes(destino: string): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/pedidos/pendientes/${destino}`);
  }
  
  getPedido(id: number): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.baseUrl}/pedidos/${id}`);
  }
  
  createPedido(data: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/pedidos`, data);
  }
  
  updateEstadoPedido(id: number, estado: string): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.baseUrl}/pedidos/${id}/estado`, { estado });
  }
  
  cancelarItem(pedidoId: number, itemId: number, motivo: string): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(
      `${this.baseUrl}/pedidos/${pedidoId}/items/${itemId}/cancelar`,
      { motivo }
    );
  }
  
  // ============================================
  // CUENTAS
  // ============================================
  
  getCuentas(params?: Record<string, string>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/cuentas`, {
      params: params ? new HttpParams({ fromObject: params }) : undefined
    });
  }
  
  getCuenta(id: number): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.baseUrl}/cuentas/${id}`);
  }
  
  abrirCuenta(mesaId: number, clientes: number = 1): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/cuentas`, {
      mesa_id: mesaId,
      clientes
    });
  }
  
  cerrarCuenta(id: number, propina?: number, descuento?: number): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.baseUrl}/cuentas/${id}/cerrar`, {
      propina,
      descuento
    });
  }
  
  pagarCuenta(id: number, data: any): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.baseUrl}/cuentas/${id}/pagar`, data);
  }
  
  cancelarCuenta(id: number, motivo: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.baseUrl}/cuentas/${id}`, {
      body: { motivo }
    });
  }
  
  // ============================================
  // INVENTARIO
  // ============================================
  
  getInventario(params?: Record<string, string>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/inventario`, {
      params: params ? new HttpParams({ fromObject: params }) : undefined
    });
  }
  
  getAlertasStock(): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/inventario/alertas`);
  }
  
  getCategorias(): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/inventario/categorias`);
  }
  
  createProducto(data: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/inventario/productos`, data);
  }
  
  updateProducto(id: number, data: any): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.baseUrl}/inventario/productos/${id}`, data);
  }
  
  registrarEntrada(productoId: number, cantidad: number, motivo?: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/inventario/${productoId}/entrada`, {
      cantidad,
      motivo
    });
  }
  
  registrarAjuste(productoId: number, stockNuevo: number, motivo?: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/inventario/${productoId}/ajuste`, {
      stock_nuevo: stockNuevo,
      motivo
    });
  }
  
  // ============================================
  // CIERRES
  // ============================================
  
  getResumenDia(fecha?: string): Observable<ApiResponse<any>> {
    const params = fecha ? { fecha } : undefined;
    return this.http.get<ApiResponse<any>>(`${this.baseUrl}/cierres/resumen-dia`, {
      params: params ? new HttpParams({ fromObject: params }) : undefined
    });
  }
  
  getCierres(params?: Record<string, string>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/cierres`, {
      params: params ? new HttpParams({ fromObject: params }) : undefined
    });
  }
  
  getCierre(id: number): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.baseUrl}/cierres/${id}`);
  }
  
  crearCierreCaja(efectivoCaja: number, turno?: string, notas?: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/cierres/caja`, {
      efectivo_caja: efectivoCaja,
      turno,
      notas
    });
  }
  
  crearCierreInventario(conteoFisico?: any[], notas?: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/cierres/inventario`, {
      conteo_fisico: conteoFisico,
      notas
    });
  }
  
  // ============================================
  // USUARIOS
  // ============================================
  
  getUsuarios(params?: Record<string, string>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/usuarios`, {
      params: params ? new HttpParams({ fromObject: params }) : undefined
    });
  }
  
  getUsuario(id: number): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.baseUrl}/usuarios/${id}`);
  }
  
  getRoles(): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.baseUrl}/usuarios/roles`);
  }
  
  createUsuario(data: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/usuarios`, data);
  }
  
  updateUsuario(id: number, data: any): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.baseUrl}/usuarios/${id}`, data);
  }
  
  resetPassword(id: number, newPassword: string): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.baseUrl}/usuarios/${id}/reset-password`, {
      new_password: newPassword
    });
  }
  
  toggleActivo(id: number): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.baseUrl}/usuarios/${id}/toggle-activo`, {});
  }
}
