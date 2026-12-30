import { z } from 'zod'

// Sin `eval`: la CSP lo bloquea. Importar zod siempre desde aquí.
z.config({ jitless: true })

export { z }
