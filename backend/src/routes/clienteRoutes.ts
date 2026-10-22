import { Router } from "express";
import * as c from "../controllers/clienteController";
import { requiereRol, verificarToken } from "../middlewares/auth";

/** Rutas del cliente autenticado. Cada consulta se limita a sus propios datos. */
const router = Router();
router.use(verificarToken, requiereRol("CLIENTE"));

router.get("/estado", c.getEstado); //vehículo dentro y reserva activa
router.get("/historial", c.getHistorial); //visitas anteriores
router.get("/vehiculos", c.getVehiculos);
router.post("/vehiculos", c.postVehiculo);
router.delete("/vehiculos/:placa", c.deleteVehiculo);
router.get("/reservas", c.getReservas);
router.post("/reservas", c.postReserva);
router.post("/reservas/:idReserva/cancelar", c.postCancelarReserva);
router.get("/preferencias", c.getPreferencias); // notificaciones
router.put("/preferencias", c.putPreferencias);

export default router;
