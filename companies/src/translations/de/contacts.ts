export default {
  id: 'Zuweisungs-ID',
  title: 'Ansprechpartner',
  singular: 'Ansprechpartner',
  plural: 'Ansprechpartner',
  name: 'Name',
  company: 'Unternehmen',
  back: 'Ansprechpartner',
  saveAndAddAsApproval: 'Als Freigabekontakt speichern',
  contactType: 'Typ',
  emailAddress: 'Email',
  link: 'Verknüpfung Kunde',
  linkOther: 'Kunde ändern',
  unlink: 'Entkopplung Kunde',
  customers: 'Kunden',
  blankCustomer: 'Kundenname (ID)',
  tooltip: {
    id: 'Eindeutige Id der Aufgabe. Sie wird generiert, wenn sie nicht vergeben wird.',
    alreadyAssigned:
      'Dieser Kunde ist bereits als Ansprechpartner diesem Unternehmen zugeordnet.',
  },
  edit: {
    title: 'Ansprechpartner bearbeiten',
  },
  assignment: {
    customer: 'Kunde zuweisen',
    userType: 'Benutzertyp',
    customerType: 'Kunde',
    contactType: 'Kontakt',
  },
  newTitle: 'Neuen Ansprechpartner hinzufügen',
  primary: 'Primär',
  legalEntity: 'Rechtliche Einheit',
  firstName: 'Vorname',
  surname: 'Nachname',
  emails: 'Emails',
  phones: 'Telefon',
  address1: 'Adresszeile 1',
  address2: 'Adresszeile 2',
  city: 'Stadt',
  state: 'Staat',
  postcode: 'Postleitzahl',
  country: 'Land',
  type: {
    logistics: 'Logistik',
    billing: 'Buchhaltung',
    primary: 'Primär',
    contact: 'Kontakt',
  },
  backToCompany: 'Unternehmen',
  changeTypeToCustomer: 'Ändere Kontakt zu Kunde',
  toast: {
    delete: {
      customer: {
        title: 'Kunde entfernen',
        message: 'Möchten Sie {{name}} von diesem Unternehmen entfernen?',
      },
    },
    add: {
      success: {
        title: 'Ansprechpartner hinzufügen!',
      },
    },
    edit: {
      success: {
        title: 'Ansprechpartner bearbeiten edited!',
      },
    },
    save: {
      error: {
        title: 'Der Kontakt kann nicht gespeichert werden',
        duplicateAccount: 'Doppeltes Benutzerkonto {{email}}',
      },
      success: {
        title: 'Kontakt gespeichert!',
      },
    },
    convert: {
      success: {
        title: 'Kontakt wurde zum Kunden konvertiert!',
      },
    },
  },
  toasts: {
    errorLoad: 'Kontakte konnten nicht geladen werden',
    errorSave: 'Kontakt konnte nicht gespeichert werden',
    errorDelete: 'Kontakt konnte nicht gelöscht werden',
    errorLoadCustomers: 'Kunden konnten nicht geladen werden',
    errorConvert: 'Kontakt konnte nicht zum Kunden konvertiert werden',
    deleteSuccess: 'Kontakte erfolgreich gelöscht',
    unassignSuccess: 'Kunde erfolgreich von Zuweisung entfernt',
  },
  table: {
    filters: {
      name: 'Filtern nach Name',
      surname: 'Filtern nach Nachname',
    },
  },
}
