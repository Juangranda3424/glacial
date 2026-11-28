export interface Pagination {
    page?: number;
    limit?: number;
    onlyActive?: boolean;
}

export interface Page<T> {
    data: T[];
    total: number;
    page: number;
    limit: number;
}