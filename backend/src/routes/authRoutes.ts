import { Router } from "express";
import { getMe, postLogin, postRegistro } from "../controllers/authController";
import { verificarToken } from "../middlewares/auth";
import { asyncHandler } from "../utils/asyncHandler";
import * as auth from "../services/authService";
import * as recuperacion from "../services/recuperacionService";
import { cuentasVisibles } from "../services/cuentasPrueba";

const router = Router();

router.post("/login", postLogin);
router.post("/registro", postRegistro); // Cuenta de cliente
router.get("/me", verificarToken, getMe);
router.get("/cuentas-prueba", (_req, res) => res.json(cuentasVisibles())); // Vacío sin CUENTAS_PRUEBA=true
// Inicio de sesión con Google: { credencial, aceptaTratamiento?, aceptaComunicaciones? }
router.get("/google/configuracion", (_req, res) => res.json(auth.configuracionGoogle()));
router.post("/google", asyncHandler(async (req, res) => res.json(await auth.ingresarConGoogle(req.body ?? {}))));
// Recuperación de contraseña: { correo } y luego { solicitud, codigo, contrasena }
router.get("/recuperacion/configuracion", (_req, res) => res.json(recuperacion.configuracion()));
router.post("/recuperacion", asyncHandler(async (req, res) => res.status(202).json(await recuperacion.solicitar(req.body ?? {}))));
router.post("/recuperacion/restablecer", asyncHandler(async (req, res) => res.json(await auth.restablecerContrasena(req.body ?? {}))));

export default router;
