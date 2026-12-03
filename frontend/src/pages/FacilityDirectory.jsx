import { useState } from "react";
import "./HealthCenters.css";
import "./VisitTools.css";

const directory = [
  ["Animal Bite Clinic (Makati City Hall)", "Poblacion", "8870-1606", "MHDabtc", "JP Rizal St., Brgy. Poblacion, Makati City", "8:00 AM–4:00 PM"],
  ["Bangkal Health Center", "Bangkal", "7001-5595", "ConsultsBangkal", "1126 Rodrigues St., Bangkal", "8:00 AM–5:00 PM"],
  ["Carmona Health Center", "Carmona", "7000-1357", "ConsultsCarmona", "3002 H. Santos St., Carmona", "8:00 AM–4:00 PM"],
  ["Employee's Clinic (MCG Employee Only)", "Poblacion", "8870-1612", "MHDEmployees", "JP Rizal St., Poblacion", "8:00 AM–4:00 PM"],
  ["Guadalupe Nuevo Health Center", "Guadalupe Nuevo", "7001-9871", "ConsultsGuadNuevo", "Nuestra Sra. de Guadalupe St., Guadalupe Nuevo", "8:00 AM–4:00 PM"],
  ["Guadalupe Viejo Health Center", "Guadalupe Viejo", "7001-9713", "ConsultsGuadViejo", "Camia cor. Gumamela St., Guadalupe Viejo", "8:00 AM–5:00 PM"],
  ["Kasilawan Health Center", "Kasilawan", "7001-5517", "ConsultsKasilawan", "2094 E. Pascua St., Kasilawan", "8:00 AM–4:00 PM"],
  ["La Paz Health Center", "La Paz", "7001-8953", "ConsultsLaPaz", "815 Archimeded St., La Paz", "8:00 AM–5:00 PM"],
  ["Olympia Health Center", "Olympia", "7000-5106", "ConsultsOlympia", "Fortuna St., Olympia", "8:00 AM–5:00 PM"],
  ["Palanan Health Center", "Palanan", "7002-0658", "ConsultsPalanan", "4513 Casino St., Palanan", "12:00 AM–11:59 PM"],
  ["Pinagkaisahan Health Center", "Pinagkaisahan", "7000-3669", "ConsultPinagkaisahan", "2886 Danilig cor. Tolentino St., Pinagkaisahan", "8:00 AM–5:00 PM"],
  ["Pio PC (Barangay Hall)", "Pio del Pilar", "7000-2141", "ConsultsPioPC", "Washington St., Pio del Pilar", "8:00 AM–5:00 PM"],
  ["Pio Rural Health Unit (RHU)", "Pio del Pilar", "7000-7791", "Consultspiodelpilar", "Apolinario cor. Arguilles St., Pio del Pilar", "8:00 AM–5:00 PM"],
  ["Poblacion Health Center", "Poblacion", "7000-1045", "ConsultsPoblacion", "A. Mabini St., Poblacion", "8:00 AM–5:01 PM"],
  ["San Antonio Health Center", "San Antonio", "7000-1579", "ConsultsSanAntonio", "8456 Mayapis St., San Antonio", "8:00 AM–5:00 PM"],
  ["San Isidro Health Center", "San Isidro", "7001-9215", "ConsultsSanIsidro", "2607 Guatemata St., San Isidro", "8:00 AM–5:00 PM"],
  ["Santa Cruz Health Center", "Santa Cruz", "7002-0518", "ConsultsStaCruz", "Yague St., Sta. Cruz", "8:00 AM–5:00 PM"],
  ["Singkamas Health Center", "Singkamas", "7002-0545", "ConsultsSingkamas", "3816 F. Nazario St., Singkamas", "8:00 AM–5:00 PM"],
  ["Tejeros Health Center", "Tejeros", "7001-9583", "ConsultsTejeros", "2903 H. Santos St., Tejeros", "8:00 AM–5:00 PM"],
  ["Valenzuela Health Center", "Valenzuela", "09562234255", "ConsultsValenzuela", "Baler St., Barangay Valenzuela, Makati City", "8:00 AM–5:00 PM"]
].map(([name, barangay, phone, mailbox, address, hours]) => ({
  name,
  barangay,
  phone,
  email: `${mailbox}@makati.gov.ph`,
  address,
  hours
}));

export default function FacilityDirectory() {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();

  const facilities = directory.filter((facility) =>
    Object.values(facility).some((value) => value.toLowerCase().includes(query))
  );

  return (
    <section aria-label="Makati health facility directory">
      <div className="center-form-container center-form-grid">
        <label>
          Search by facility, barangay, or contact details
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>

      <div className="visit-panel visit-table-wrap" tabIndex={0} aria-label="Facility directory table">
        <table className="visit-table">
          <caption>
            {facilities.length} of {directory.length} facilities · Directory snapshot, 3 Dec 2026.
            Confirm listed hours with the facility before visiting.
          </caption>
          <thead>
            <tr>
              <th scope="col">Facility</th>
              <th scope="col">Barangay</th>
              <th scope="col">Contact number</th>
              <th scope="col">Email</th>
              <th scope="col">Address</th>
              <th scope="col">Listed hours</th>
            </tr>
          </thead>
          <tbody>
            {facilities.map((facility) => (
              <tr key={facility.name}>
                <th scope="row">{facility.name}</th>
                <td>{facility.barangay}</td>
                <td>{facility.phone}</td>
                <td><a href={`mailto:${facility.email}`}>{facility.email}</a></td>
                <td>{facility.address}</td>
                <td>{facility.hours}</td>
              </tr>
            ))}
            {facilities.length === 0 && (
              <tr><td colSpan={6}>No facilities match your search.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="center-detail">
        <a href="https://makatihealthappointment.ph/patient-health-facility-directory">
          Makati Health Facility Directory
        </a>
      </p>
    </section>
  );
}