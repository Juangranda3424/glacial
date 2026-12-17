export interface Person {
    id_persona: string;
    identificacion: string;
    nombres: string;
    apellidos: string;
    correo: string | null;
    telefono: string | null;
    direccion: string | null;
    estado: boolean;
}

export type NewPerson = {
    id_persona?: string;
    identificacion: string;
    nombres: string;
    apellidos: string;
    correo?: string | null;
    telefono?: string | null;
    direccion?: string | null;
    estado?: boolean;
};