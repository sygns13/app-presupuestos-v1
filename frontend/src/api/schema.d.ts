// Generado por scripts/contrato.mjs. No editar.
export interface paths {
    "/api/salud": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Salud */
        get: operations["salud_api_salud_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Login */
        post: operations["login_api_auth_login_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Logout */
        post: operations["logout_api_auth_logout_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/yo": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Yo */
        get: operations["yo_api_auth_yo_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/planillas": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar */
        get: operations["listar_api_planillas_get"];
        put?: never;
        /** Crear */
        post: operations["crear_api_planillas_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/planillas/{planilla_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener */
        get: operations["obtener_api_planillas__planilla_id__get"];
        /** Guardar */
        put: operations["guardar_api_planillas__planilla_id__put"];
        post?: never;
        /** Eliminar */
        delete: operations["eliminar_api_planillas__planilla_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/planillas/{planilla_id}/periodo": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Cambiar Periodo */
        put: operations["cambiar_periodo_api_planillas__planilla_id__periodo_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/planillas/{planilla_id}/duplicar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Duplicar */
        post: operations["duplicar_api_planillas__planilla_id__duplicar_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** Concepto */
        Concepto: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Tipo
             * @enum {string}
             */
            tipo: "INGRESO" | "EGRESO";
            /** Nombre */
            nombre: string;
            /** Montos */
            montos: components["schemas"]["Monto"][];
        };
        /** Credenciales */
        Credenciales: {
            /** Username */
            username: string;
            /** Password */
            password: string;
        };
        /** ErrorRespuesta */
        ErrorRespuesta: {
            /** Codigo */
            codigo: string;
            /** Mensaje */
            mensaje: string;
            /** Campos */
            campos?: {
                [key: string]: string;
            } | null;
            /** Meses */
            meses?: string[] | null;
        };
        /** Monto */
        Monto: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Fecha
             * Format: date
             * @example 2027-01-15
             */
            fecha: string;
            /**
             * Importe
             * @example 1200.50
             */
            importe: string;
            /** Detalle */
            detalle?: string | null;
        };
        /** Periodo */
        Periodo: {
            /** Version */
            version: number;
            /**
             * Mes Inicio
             * @example 2027-01
             */
            mes_inicio: string;
            /** Num Meses */
            num_meses: number;
            /**
             * Eliminar Fuera
             * @default false
             */
            eliminar_fuera: boolean;
        };
        /** Planilla */
        Planilla: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Version */
            version: number;
            /** Nombre */
            nombre: string;
            /**
             * Mes Inicio
             * @example 2027-01
             */
            mes_inicio: string;
            /** Num Meses */
            num_meses: number;
            /**
             * Moneda
             * @enum {string}
             */
            moneda: "PEN" | "USD" | "EUR";
            /**
             * Saldo Inicial
             * @example 1200.50
             */
            saldo_inicial: string;
            /**
             * Actualizada En
             * Format: date-time
             */
            actualizada_en: string;
            /** Conceptos */
            conceptos: components["schemas"]["Concepto"][];
        };
        /**
         * PlanillaContenido
         * @description Contenido completo: lo que no viene se elimina.
         */
        PlanillaContenido: {
            /** Version */
            version: number;
            /** Nombre */
            nombre: string;
            /**
             * Saldo Inicial
             * @example 1200.50
             */
            saldo_inicial: string;
            /** Conceptos */
            conceptos: components["schemas"]["Concepto"][];
        };
        /** PlanillaNueva */
        PlanillaNueva: {
            /** Nombre */
            nombre: string;
            /**
             * Mes Inicio
             * @example 2027-01
             */
            mes_inicio: string;
            /** Num Meses */
            num_meses: number;
            /**
             * Moneda
             * @enum {string}
             */
            moneda: "PEN" | "USD" | "EUR";
            /**
             * Saldo Inicial
             * @example 1200.50
             */
            saldo_inicial: string;
        };
        /** PlanillaResumen */
        PlanillaResumen: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Nombre */
            nombre: string;
            /**
             * Mes Inicio
             * @example 2027-01
             */
            mes_inicio: string;
            /** Num Meses */
            num_meses: number;
            /**
             * Moneda
             * @enum {string}
             */
            moneda: "PEN" | "USD" | "EUR";
            /**
             * Saldo Inicial
             * @example 1200.50
             */
            saldo_inicial: string;
            /**
             * Total Ingresos
             * @example 1200.50
             */
            total_ingresos: string;
            /**
             * Total Egresos
             * @example 1200.50
             */
            total_egresos: string;
            /** Por Anio */
            por_anio: components["schemas"]["TotalesAnio"][];
            /**
             * Actualizada En
             * Format: date-time
             */
            actualizada_en: string;
        };
        /** Salud */
        Salud: {
            /**
             * Estado
             * @constant
             */
            estado: "ok";
        };
        /** TotalesAnio */
        TotalesAnio: {
            /** Anio */
            anio: number;
            /**
             * Total Ingresos
             * @example 1200.50
             */
            total_ingresos: string;
            /**
             * Total Egresos
             * @example 1200.50
             */
            total_egresos: string;
        };
        /** UsuarioActual */
        UsuarioActual: {
            /** Username */
            username: string;
            /** Nombre */
            nombre: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    salud_api_salud_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Salud"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Service Unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    login_api_auth_login_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Credenciales"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioActual"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Too Many Requests */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    logout_api_auth_logout_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    yo_api_auth_yo_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioActual"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    listar_api_planillas_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlanillaResumen"][];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    crear_api_planillas_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PlanillaNueva"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Planilla"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    obtener_api_planillas__planilla_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planilla_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Planilla"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    guardar_api_planillas__planilla_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planilla_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PlanillaContenido"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Planilla"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    eliminar_api_planillas__planilla_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planilla_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    cambiar_periodo_api_planillas__planilla_id__periodo_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planilla_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Periodo"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Planilla"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
    duplicar_api_planillas__planilla_id__duplicar_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planilla_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Planilla"];
                };
            };
            /** @description Unauthorized */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
            /** @description Unprocessable Content */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorRespuesta"];
                };
            };
        };
    };
}
