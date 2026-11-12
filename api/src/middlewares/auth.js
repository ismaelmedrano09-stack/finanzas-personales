// Protección de rutas privadas mediante JWT (RNF-05).
import jwt from 'jsonwebtoken'

export const secretoJwt = () => {
  const secreto = process.env.JWT_SECRET
  if (!secreto || secreto.length < 16) {
    throw new Error('Define JWT_SECRET (16 caracteres o más) en api/.env')
  }
  return secreto
}

export const firmarToken = (usuario) =>
  jwt.sign({ id: usuario.id, email: usuario.email }, secretoJwt(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h'
  })

// Exige un token válido y deja el usuario autenticado en req.user.
// Todos los controladores filtran por req.user.id: nadie ve datos ajenos (RF-12).
export function autenticar(req, res, next) {
  const cabecera = req.headers.authorization || ''
  const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : null
  if (!token) return res.status(401).json({ mensaje: 'Inicia sesión para continuar.' })
  try {
    req.user = jwt.verify(token, secretoJwt())
    return next()
  } catch {
    return res.status(401).json({ mensaje: 'La sesión expiró o no es válida.' })
  }
}
