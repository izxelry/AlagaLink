import { useState } from "react";
import { directory } from "./makatiFacilities";
import "./HealthCenters.css";
import "./VisitTools.css";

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