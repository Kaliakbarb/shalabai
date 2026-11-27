import { judge } from '../server/handlers.js'
import { wrap } from '../server/vercel.js'

export default wrap(judge)
