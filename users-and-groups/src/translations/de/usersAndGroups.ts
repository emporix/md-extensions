export default {
  titles: {
    main: 'Benutzer und Gruppen',
    customerGroups: 'Gruppen',
  },
  buttons: {
    createUser: 'Neuen Benutzer hinzufügen',
    createGroup: 'Neue Gruppe hinzufügen',
  },
  warnings: {
    entraIdSyncEnabled:
      'Die Entra-ID-Gruppensynchronisierung ist für diesen Tenant aktiviert. Mitarbeiterzugriff wird in Entra ID verwaltet. Manuelles Anlegen von Benutzern sowie Zuweisen zu oder Entfernen aus Gruppen ist deaktiviert.',
  },
  tabs: {
    users: 'Benutzer',
    groups: 'Gruppen',
  },
  users: {
    singular: 'Benutzer',
    plural: 'Benutzer',
    tabs: {
      details: 'Details',
      access: 'Zugang',
    },
    tables: {
      users: {
        columns: {
          firstName: 'Vorname',
          lastName: 'Nachname',
          email: 'Benutzer Email',
          accessType: 'Tenant Rolle',
          status: 'Status',
          department: 'Abteilung',
        },
      },
    },
    forms: {
      user: {
        firstName: 'Vorname',
        lastName: 'Nachname',
        contactEmail: 'Email Addresse',
        department: 'Abteilung',
        preferredSite: 'Präferierte Site',
        preferredLanguage: 'Präferierte Sprache',
        preferredCurrency: 'Präferierte Währung',
        status: 'Status',
        userGroups: 'Benutzergruppen',
        validFrom: 'Gültig vom',
      },
    },
    toasts: {
      createUser: {
        success: 'Benutzer erfolgreich hinzugefügt',
        generalError: 'Fehler beim Anlegen des Benutzers',
        conflictError:
          'Der Benutzer mit der angegebenen E-Mail-Adresse ist bereits vorhanden.',
      },
      editUser: {
        success: 'Benutzer erfolgreich geändert',
        error: 'Fehler beim Ändern des Benutzers',
      },
      deleteUser: {
        success: 'Benutzer {{name}} erfolgreich gelöscht',
        error: 'Fehler beim Löschen des Benutzers {{name}}',
      },
      fetchUsers: {
        error: 'Fehler beim Aufruf von Benutzern',
      },
      fetchUser: {
        error: 'Fehler beim Aufruf des Benutzers',
      },
      fetchGroups: {
        error: 'Fehler beim Aufruf von Gruppen',
      },
    },
  },
  groups: {
    visibility: {
      empty:
        'Noch keine Sichtbarkeitseinschränkungen für benutzerdefinierte Instanzen.',
      add: 'Sichtbarkeitseinschränkung hinzufügen',
      pickTitle: 'Einschränkung auswählen',
      cancel: 'Abbrechen',
      remove: 'Entfernen',
      restrictionTitle: 'Einschränkung',
      optionKey: 'Werte, die Sie für die Gruppe festlegen',
      optionUserId: 'keine Werte, wird mit jedem Mitglied verglichen',
      optionGroupId: 'keine Werte, wird mit der ID dieser Gruppe verglichen',
      appliesTo: 'Gilt für {{count}} Feld(er):',
      userId: {
        title: 'Eigene Benutzer-ID des Mitglieds',
        description:
          'Mitglieder sehen die Instanzen, in denen eines dieser Felder ihre eigene Benutzer-ID enthält.',
      },
      groupId: {
        title: 'ID dieser Gruppe im Filter verwenden',
        description:
          'Mitglieder sehen die Instanzen, in denen eines dieser Felder die ID dieser Gruppe ({{id}}) enthält.',
        newGroup: 'die ID wird beim Anlegen der Gruppe vergeben',
        invalid:
          "Die ID dieser Gruppe kann nicht verwendet werden: bis zu 36 Buchstaben, Ziffern, '.', '_' oder '-'.",
      },
      title: 'Sichtbarkeit benutzerdefinierter Instanzen',
      description:
        'Mitglieder dieser Gruppe sehen nur die benutzerdefinierten Instanzen, die zu den hier hinzugefügten Einschränkungen passen. Eine Einschränkung grenzt den eigenen Lese- oder Verwaltungszugriff der Gruppe auf die benutzerdefinierten Instanzen eines Typs ein; sie gewährt selbst keinen Zugriff. Fügen Sie für jeden Schlüssel, den eine Sichtbarkeitsregel liest, eine Einschränkung hinzu. Ist ein Benutzer in mehreren Gruppen, hat für denselben Typ eine einschränkende Gruppe Vorrang vor einer Gruppe ohne Einschränkung.',
      loading: 'Sichtbarkeitsregeln werden geladen…',
      noRules:
        'Noch keine benutzerdefinierte Entität hat eine Sichtbarkeitsregel. Fügen Sie sie unter Benutzerdefinierte Entitäten hinzu.',
      access: {
        none: 'Kein Zugriff',
        read: 'Lesen',
        manage: 'Lesen & verwalten',
      },
      comparedWith: 'verglichen mit {{field}}',
      sharedKey:
        'Von {{count}} benutzerdefinierten Entitäten verwendet, die Werte gelten für alle',
      alsoOwn:
        '(die Regel zeigt außerdem Instanzen, bei denen {{fields}} die eigene Benutzer-ID des Mitglieds ist)',
      noAccessForKey:
        'Diese Gruppe darf keine Entität lesen, die diesen Schlüssel verwendet',
      userIdOnly:
        'Diese Regeln vergleichen nur ein Feld mit der eigenen Benutzer-ID des Mitglieds, pro Gruppe ist nichts festzulegen. Mitglieder mit Zugriff sehen die Instanzen, in deren Feld ihre Benutzer-ID steht: {{types}}.',
      valuesPlaceholder: 'Wert eingeben und Enter drücken oder unten auswählen',
      summary: {
        prefix: 'Mitglieder sehen benutzerdefinierte Instanzen, bei denen',
        keyIn: '{{key}} gleich {{values}} ist',
        keyMissing: '{{key}} nicht eingeschränkt ist',
        own: '{{field}} ihre eigene Benutzer-ID ist',
        and: ' und ',
      },
      suggestions: {
        synced: 'Aus Site-Codes synchronisiert:',
        tenant: 'Einschränkungswerte des Mandanten:',
        copyGroupSites:
          'Site-Einschränkungen dieser Gruppe übernehmen ({{values}})',
      },
      warnings: {
        noAccessAll:
          'Diese Einschränkung wirkt noch nicht: Diese Gruppe hat keinen Lese- oder Verwaltungszugriff auf die benutzerdefinierten Instanzen von {{types}}. Weisen Sie unter Zugriffskontrollen eine Zugriffskontrolle zu, die diesen Zugriff gewährt.',
        noAccessSome:
          'Diese Gruppe hat keinen Lese- oder Verwaltungszugriff auf die benutzerdefinierten Instanzen von {{types}}, dort gilt die Einschränkung nicht.',
        unused:
          'Keine Sichtbarkeitsregel einer benutzerdefinierten Entität verwendet {{key}} mehr, daher hat die Einschränkung keine Wirkung.',
        bareScope:
          'Für {{key}} ist kein Wert gesetzt, daher schränkt der Schlüssel nichts ein. Fügen Sie einen Wert hinzu oder entfernen Sie die Einschränkung.',
        orphan:
          'Die Sichtbarkeitsregel von {{type}} verwendet {{keys}} nicht, daher schränkt diese Gruppe {{type}} nicht ein: Ihre Mitglieder sehen alle benutzerdefinierten Instanzen von {{type}}, sofern keine andere ihrer Gruppen {{type}} einschränkt.',
      },
      errors: {
        loadFailed:
          'Die Custom Entities konnten nicht geladen werden, daher werden ihre Sichtbarkeitsregeln nicht angezeigt. Laden Sie die Seite neu, um es erneut zu versuchen.',
        keyInvalid:
          "{{key}} ist kein gültiger Einschränkungsschlüssel: mit einem Buchstaben beginnen, dann bis zu 31 Buchstaben, Ziffern oder '_'.",
        valueInvalid:
          "'{{value}}' ist nicht erlaubt: bis zu 32 Buchstaben, Ziffern, '.', '_' oder '-'.",
        groupIdInvalid:
          "Die ID dieser Gruppe kann nicht im Filter verwendet werden: bis zu 36 Buchstaben, Ziffern, '.', '_' oder '-'.",
        tooManyValues:
          'Eine Gruppe kann höchstens 30 Einschränkungswerte haben ({{count}} gesetzt).',
        invalid:
          'Korrigieren Sie die Sichtbarkeitseinschränkungen für Custom Instances vor dem Speichern.',
        tooLong:
          'Für {{type}} hat das längste key=value jedes Schlüssels, den seine Sichtbarkeitsregel liest, mit # verbunden, {{length}} Zeichen; höchstens {{max}} sind erlaubt.',
      },
      footnote:
        "Werte werden an der Gruppe als key:value-Einschränkungen gespeichert. Site-Einschränkungen (Einträge ohne ':') ändert dieser Bereich nicht.",
    },
    plurals: {
      groups: {
        singular: 'Gruppe',
        plural: 'Gruppen',
      },
      accessControls: {
        singular: 'Zugriffssteuerung',
        plural: 'Zugriffssteuerungen',
      },
    },
    titles: {
      addMembers: 'Verfügbare nicht zugewiesene Mitglieder',
      general: 'Allgemein',
      settings: 'Management Dashboard Einstellungen',
      customerSettings: 'Kunden Einstellungen',
      accessControls: 'Zuweisung von Zugriffskontrollen',
      customerAccessControls: 'Zuweisung von Zugriffskontrollen für Kunden',
      availableAccessControls: 'Verfügbare Zugriffskontrollen',
    },
    labels: {
      dcp: 'Digital Commerce',
      oe: 'Orchestration Engine',
      customer: 'Kunde',
      access: 'Zugriff',
      permissions: 'Berechtigungen',
      restrictionAware: 'Beschränkungsensitiv',
    },
    buttons: {
      addMembers: 'Mitglied hinzufügen',
      assignAccessControls: 'Zugriffskontrolle zuweisen',
    },
    tabs: {
      details: 'Details',
      members: 'Mitglieder',
    },
    tables: {
      groups: {
        columns: {
          name: 'Gruppenname',
        },
        actions: {
          addMembers: 'Mitglieder hinzufügen',
        },
      },
      members: {
        emptyText: '{{name}} hat noch kein Mitglied.',
        actions: {
          removeMember: 'Mitglied entfernen',
        },
        singular: 'Mitglied',
        plural: 'Mitglieder',
      },
      accessControls: {
        emptyText: 'Keine Zugriffssteuerungen gefunden',
        name: 'Name',
      },
      permissions: {
        columns: {
          siteAware: 'Site aware',
          restrictionAware: 'Beschränkungsensitiv',
          viewer: 'Lesen',
          editor: 'Bearbeiter',
          manager: 'Manage',
          administrator: 'Verwalten',
          legalEntityViewer: 'Lesen',
          legalEntityManager: 'Verwalten',
        },
      },
    },
    forms: {
      group: {
        id: 'Id',
        tooltip: {
          id: 'Eindeutige Id der Benutzergruppe. Sie wird generiert, wenn sie nicht vergeben wird.',
          restrictionsEmpty:
            'Die Beschränkungsliste ist leer. Bitte konfigurieren Sie Beschränkungen im Konfigurationsdienst.',
        },
        name: 'Gruppenname',
        description: 'Gruppenbeschreibung',
        company: 'Firma',
        restrictions: 'Beschränkungen',
        sites: 'Sites',
        placeholder: {
          restrictions: 'Beschränkungen auswählen',
          sites: 'Sites auswählen',
        },
        role: {
          title: 'Rolle',
          labels: {
            standard: 'Standard',
            templates: 'Vorlagen',
            viewer: 'Leser',
            editor: 'Bearbeiter',
            manager: 'Manager',
            administrator: 'Administrator',
            legalEntityAdministrator: 'Administrator',
            legalEntitiesBuyer: 'Manager',
            vendor: 'Verkäufer',
          },
        },
        errors: {
          name: "Die Namen 'Admin', 'Buyer', 'Contact', 'Requester' und 'Customers' sind für vordefinierte Gruppen reserviert.",
        },
      },
    },
    toasts: {
      createGroup: {
        success: 'Gruppe erfolgreich hinzugefügt',
        error: 'Fehler beim Erstellen der Gruppe',
        conflictError: 'Gruppe mit der Id {{name}} existiert bereits.',
      },
      editGroup: {
        success: 'Grupper erfolgreich bearbeitet',
        error: 'Fehler beim Bearbeiten der Gruppe',
      },
      deleteGroup: {
        success: 'Gruppe {{name}} erfolgreich gelöscht',
        error: 'Fehler beim Löschen der Gruppe {{name}}',
      },
      fetchGroups: {
        error: 'Fehler beim Abrufen der Gruppen',
      },
      fetchGroup: {
        error: 'Fehler beim Abrufen der Gruppe',
      },
      fetchUsers: {
        error: 'Fehler beim Aufrufen der Benutzer',
      },
      fetchMembers: {
        error: 'Fehler beim Aufrufen der Mitglieder',
      },
      removeMember: {
        success: '{{name}} erfolgreich aus der Gruppe entfernt',
        error: 'Fehler beim Entfernen des Mitglieds',
      },
      addMember: {
        success: '{{name}} erfolgreich zur Gruppe hinzugefügt',
        error: 'Fehler beim Hinzufügen des Mitglieds',
      },
      fetchTemplates: {
        error: 'Fehler beim Abrufen der Vorlagen',
      },
      fetchAccessControls: {
        error: 'Fehler beim Abrufen der Zugriffssteuerungen',
      },
      removeAccessControl: {
        success: 'Zugriffssteuerung erfolgreich aus der Gruppe entfernt',
        error: 'Fehler beim Entfernen der Zugriffssteuerung',
      },
    },
    dialogs: {
      unassignDomain: {
        title: 'Zugriffskontrolle aufheben?',
        text: 'Möchten Sie die Zugriffskontrolle {{name}} wirklich aufheben?',
      },
      deleteGroupForce: {
        title:
          'GRUPPE ZWANGSWEISE LÖSCHEN - DIES KANN NICHT RÜCKGÄNGIG GEMACHT WERDEN!',
        text: 'Sind Sie sicher, dass Sie {{name}}, der Mitglieder hat, löschen wollen?',
      },
    },
    tooltips: {
      restrictionAware:
        'Zeigt an, welche Entitäten Restriction aware sind. Der Zugriff für diese Entitäten kann aufgrund der zugewiesenen Restriction(s) eingeschränkt werden.',
      siteAware:
        'Zeigt an, welche Entitäten Site aware sind. Der Zugriff für diese Entitäten kann aufgrund der zugewiesenen Site(s) eingeschränkt werden.',
      viewer: 'Viewer kann...',
      manager: 'Manager kann...',
      editor: 'Bearbeiter kann...',
      administrator: 'Administrator kann...',
      legalEntityViewer: {
        dcp: 'Die Benutzergruppe muss eine Leseberechtigung erhalten, um auf die Aufträge einer Firma zugreifen zu können.',
      },
      legalEntityManager: {
        dcp: 'Die Benutzergruppe muss eine Verwaltungsberechtigung erhalten, um auf die Benutzerverwaltung einer Firma zugreifen zu können.',
      },
      legalEntityAdministrator: {
        dcp: 'Die Benutzergruppe muss eine Verwaltungsberechtigung erhalten, um auf die Aufträge einer Firma ohne Limit zugreifen zu können.',
      },
      legalEntitiesBuyer: {
        dcp: 'Die Benutzergruppe muss eine Verwaltungsberechtigung erhalten, um auf die Aufträge einer Firma bis zu einem Limit zugreifen zu können.',
      },
    },
    warnings: {
      isPredefined:
        "Diese Gruppe ist vordefiniert und kann nicht geändert werden. Wenn Sie eine Gruppe mit leicht abweichenden Berechtigungen benötigen, erstellen Sie bitte eine neue Gruppe. Beachten Sie, dass die Namen 'Admin', 'Buyer', 'Contact', 'Requester' und 'Customers' für vordefinierte Gruppen reserviert sind.",
    },
  },
}
