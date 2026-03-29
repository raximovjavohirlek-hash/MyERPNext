/** Generic envelope used by this app's backend responses */
export interface ApiSuccessEnvelope<T> {
    status: 'success';
    data: T;
    message?: string;
}

export interface ApiErrorBody {
    message?: string;
}
