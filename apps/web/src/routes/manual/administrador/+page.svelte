<nav class="toc" aria-label="En esta página">
	<a href="#alcance">Alcance</a>
	<a href="#funcionarios">Funcionarios</a>
	<a href="#alicuotas">Alícuotas</a>
	<a href="#regalias">Regalías</a>
	<a href="#bancos">Bancos</a>
	<a href="#tablero">Tablero</a>
	<a href="#auditoria">Auditoría</a>
	<a href="#seguridad">Seguridad</a>
</nav>

<section id="alcance">
	<h2>Alcance</h2>
	<p>
		El administrador entra al tablero y ve el resto de los módulos: expedientes, declaraciones por aprobar, conciliación, timbres, cuentas y funcionarios. No presenta declaraciones ni compra timbres con esta cuenta.
	</p>
	<p>
		Las tareas de revisión del día a día están en el
		<a href="/manual/recaudacion">manual de recaudación</a>
		y en el
		<a href="/manual/fiscalizacion">manual de fiscalización</a>.
		Aquí va lo que solo hace esta cuenta.
	</p>
</section>

<section id="funcionarios">
	<h2>Funcionarios</h2>
	<p>
		En Funcionarios se crean las cuentas de Recaudación y de Fiscalización. Cada una lleva correo, función y contraseña. La contraseña tiene al menos 8 caracteres, una letra y un número. Esas personas entran sin expediente.
	</p>
	<p>El registro público no puede crear estas cuentas ni una cuenta de administrador.</p>
</section>

<section id="alicuotas">
	<h2>Alícuotas</h2>
	<p>
		En Alícuotas del impuesto minero se actualiza el porcentaje de extracción, procesamiento, producto y premezclado si cambia la ley. Cada porcentaje va de 0 a 100 y puede llevar dos decimales.
	</p>
	<p>
		Guardar afecta solo a las declaraciones nuevas. Una declaración ya presentada conserva la alícuota con la que se calculó.
	</p>
</section>

<section id="regalias">
	<h2>Forma de pago de la regalía</h2>
	<p>
		El contribuyente solo presenta el año y los metros cuadrados. En Regalías, en Solicitudes sin forma de pago, indicas si se paga toda en dinero, fraccionada o en especie.
	</p>
	<p>
		Si no es en especie, la persona ve entonces la referencia, la cuenta y el comprobante. El fraccionado se registra con un solo comprobante por el monto completo. La planilla sale cuando ese pago fue verificado.
	</p>
</section>

<section id="bancos">
	<h2>Bancos</h2>
	<p>
		En Bancos está el catálogo de instituciones, las cuentas de la Gobernación y el ambiente de calidad del verificador. SATET consulta pagos; no los cobra. Una operación que mueve dinero no se enciende.
	</p>
	<p>
		Las consultas llegan apagadas y sin clave. La clave se escribe una vez y no vuelve a mostrarse: para cambiarla se escribe otra. Encender una consulta no aprueba el pago. La conciliación sigue haciéndose a mano en Conciliación, donde Consultar banco solo ayuda a decidir.
	</p>
</section>

<section id="tablero">
	<h2>Tablero</h2>
	<p>
		El tablero es el mismo que ve Recaudación: pagos verificados y obligaciones ya aprobadas, por ramo y por corte de hora, día, semana, quincena, mes o año. Se descarga el corte en Excel y PDF, de recaudación y de timbres. No hay meta ni proyección.
	</p>
	<p>La tasa del euro y la calculadora están al pie del tablero. No modifican lo recaudado.</p>
</section>

<section id="auditoria">
	<h2>Auditoría</h2>
	<p>
		Auditoría lista lo que hizo cada persona, del movimiento más reciente al más antiguo: registros, aprobaciones, rechazos y consumos. Se filtra por qué pasó, sobre qué y cuántos mostrar. Mirar esta lista no cambia ningún dato.
	</p>
</section>

<section id="seguridad">
	<h2>Seguridad</h2>
	<p>
		Auditoría de seguridad mira lo que ya ocurrió: ingresos, ingresos fallidos, accesos denegados y rutas sospechosas. No bloquea las peticiones.
	</p>
	<p>
		El recuadro de arriba suma fallos de ingreso y accesos denegados del corte de fechas. Cada número filtra la tabla. Las sesiones activas no usan ese filtro: cuentan quién entró y sigue dentro de la ventana de la sesión.
	</p>
	<p>
		Las alertas son los 30 hechos más recientes que no fueron un ingreso correcto, también sin el filtro de fechas. Al pulsar una fila se ve la fecha, el usuario, la IP, el equipo y la petición. Los eventos muestran hasta 200, del más reciente al más antiguo.
	</p>
</section>
