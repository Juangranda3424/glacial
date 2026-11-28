export interface Role {
    id_rol: string;
    nombre: string;
    descripcion: string | null;
    estado: boolean;
}

export type NewRole = {
    id_rol?: string;
    nombre: string;
    descripcion?: string | null;
    estado?: boolean;
};

export interface UserRole {
    id_usuario_rol: string;
    id_usuario: string;
    id_rol: string;
    fecha_asignacion: string;
    estado: boolean;
}
