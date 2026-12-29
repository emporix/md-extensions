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
      restrictions: 'Einschränkungen für Custom Instances',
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
      conflict: {
        title: 'Die Gruppe wurde geändert',
        text: 'Jemand anderes hat diese Gruppe inzwischen gespeichert, daher wurden Ihre Änderungen nicht gespeichert. Neu laden zeigt die aktuelle Gruppe und verwirft Ihre Änderungen. Sie können Ihre Änderungen vorher kopieren; Speichern ist erst nach dem Neuladen wieder möglich.',
        reload: 'Neu laden',
        close: 'Schließen',
      },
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
    restrictions: {
      description:
        'Begrenzen Sie, welche Custom Instances die Mitglieder dieser Gruppe sehen. Ein Typ ohne Einschränkung wird durch diese Gruppe nicht begrenzt.',
      add: '+ Einschränkung hinzufügen',
      emptyTitle: 'Noch keine Einschränkungen',
      emptyText:
        'Ohne Einschränkung hier erhalten Mitglieder den vollen Zugriff dieser Gruppe, auch wenn eine andere ihrer Gruppen eingeschränkt ist.',
      searchNote:
        'Die Suche findet bei einem neu verwendeten Feld möglicherweise nichts, bis es indexiert ist.',
      auditNote:
        'Wer das Audit-Protokoll lesen darf, sieht weiterhin die Änderungen an allen Dokumenten.',
      hint: 'Groß- und Kleinschreibung spielt keine Rolle. Eine Einschränkung zählt nur, wenn jede Gruppe, die einem Mitglied denselben Zugriff gibt, eingeschränkt ist. Mehrere Einschränkungen ergänzen sich.',
      picker: {
        title: 'Custom-Instance-Typ wählen',
        search: 'Nach Name oder ID suchen',
        cancel: 'Abbrechen',
        noMatch: 'Kein weiterer Typ passt.',
        noTypes: 'Es gibt noch keine Custom-Instance-Typen.',
        invalidId:
          'Diese ID kann in einer Einschränkung nicht verwendet werden.',
        footer:
          'Alle Custom-Instance-Typen sind aufgelistet. Ein neuer Typ erscheint hier, sobald er angelegt ist.',
      },
      loading: 'Wird geladen...',
      retry: 'Erneut versuchen',
      typesFailed: 'Custom-Instance-Typen konnten nicht geladen werden.',
      fieldsFailed: 'Die Felder dieses Typs konnten nicht geladen werden.',
      noFields:
        'Dieser Typ hat kein Textfeld, das eine Einschränkung nutzen könnte.',
      noPermission:
        'Sie können die gespeicherten Einschränkungen sehen, aber nicht ändern: Ihr Konto darf Custom-Instance-Typen und ihre Schemas nicht lesen.',
      readOnly: {
        manage:
          'Sie dürfen Gruppen nicht ändern, daher sind diese Einschränkungen schreibgeschützt.',
        predefined:
          'Dies ist eine vordefinierte Gruppe. Das System kann sie neu anlegen, daher kann sie keine Einschränkungen haben.',
        legalEntity:
          'Diese Gruppe gehört zu einer juristischen Einheit. Sie gilt nicht, wenn ein Benutzer für ein anderes Unternehmen arbeitet, daher kann sie keine Einschränkungen haben.',
      },
      access: {
        label: 'Zugriff der Gruppe: {{access}}',
        none: 'keiner',
        read: 'lesen',
        edit: 'lesen und bearbeiten',
        editOnly: 'bearbeiten ohne lesen',
        unknown: 'unbekannt',
      },
      noAccess:
        'Diese Gruppe gewährt keinen Zugriff auf diesen Typ, daher hat diese Einschränkung keine Wirkung.',
      conflicts: {
        title: 'Einige Einschränkungen greifen nicht',
        read_one:
          'Die Einschränkung von {{restricted}} für {{type}} begrenzt das Ansehen nicht, weil {{groups}} Zugriff ohne Einschränkung gewährt.',
        read_other:
          'Die Einschränkung von {{restricted}} für {{type}} begrenzt das Ansehen nicht, weil {{groups}} Zugriff ohne Einschränkung gewähren.',
        manage_one:
          'Die Einschränkung von {{restricted}} für {{type}} begrenzt das Bearbeiten nicht, weil {{groups}} Zugriff ohne Einschränkung gewährt.',
        manage_other:
          'Die Einschränkung von {{restricted}} für {{type}} begrenzt das Bearbeiten nicht, weil {{groups}} Zugriff ohne Einschränkung gewähren.',
        both_one:
          'Die Einschränkung von {{restricted}} für {{type}} begrenzt weder das Ansehen noch das Bearbeiten, weil {{groups}} Zugriff ohne Einschränkung gewährt.',
        both_other:
          'Die Einschränkung von {{restricted}} für {{type}} begrenzt weder das Ansehen noch das Bearbeiten, weil {{groups}} Zugriff ohne Einschränkung gewähren.',
        unavailable:
          'Ob die Gruppeneinschränkungen greifen, konnte nicht geprüft werden. Sie können trotzdem speichern.',
        unavailableAdd:
          'Ob die Gruppeneinschränkungen greifen, konnte nicht geprüft werden. Sie können trotzdem Mitglieder hinzufügen.',
        unreadUsers:
          'Die Einschränkungen konnten für diese Benutzer nicht geprüft werden',
        saveAnyway: 'Trotzdem speichern',
        addAnyway: 'Trotzdem hinzufügen',
      },
      remove: 'Entfernen',
      removeLabel: 'Einschränkung für {{type}} entfernen',
      removed:
        'Die Einschränkung für {{type}} ist entfernt. Nach dem Speichern begrenzt diese Gruppe den Typ nicht mehr.',
      undo: 'Rückgängig',
      unsupported:
        'Diese Einschränkung hat eine Form, die hier nicht bearbeitet werden kann. Sie bleibt unverändert.',
      where: 'wenn',
      and: 'und',
      or: 'oder',
      alternative: 'Alternative {{number}}',
      condition: 'Bedingung {{number}}',
      field: 'Feld',
      chooseField: 'Feld wählen',
      inSchema: 'in {{schema}}',
      notOffered: '{{field}} (nicht in den Schemas)',
      comparison: 'Vergleich',
      operators: {
        in: 'ist eines von',
        CURRENT_USER: 'ist der aktuelle Benutzer',
        THIS_GROUP: 'ist diese Gruppe',
      },
      values: 'Werte',
      valuesPlaceholder: 'Wert eingeben, Enter drücken',
      removeCondition: 'Bedingung entfernen',
      addCondition: '+ Und eine weitere Bedingung',
      addAlternative: '+ Oder etwas anderes zulassen',
      copy: 'Von anderer Gruppe übernehmen',
      copyFailed: 'Andere Gruppen konnten nicht geladen werden.',
      errors: {
        fieldMissing: 'Wählen Sie ein Feld.',
        fieldInvalid:
          'Dieses Feld kann nicht verwendet werden. Wählen Sie ein anderes.',
        valueMissing: 'Fügen Sie mindestens einen Wert hinzu.',
        valueTooLong: 'Ein Wert darf höchstens 128 Zeichen haben.',
        valueControl: 'Ein Wert enthält ein nicht erlaubtes Zeichen.',
        tooManyAlternatives:
          'Eine Einschränkung kann höchstens 10 Alternativen haben.',
        tooManyConditions:
          'Eine Alternative kann höchstens 10 Bedingungen haben.',
        tooManyValues: 'Eine Einschränkung kann höchstens 200 Werte haben.',
      },
      sentence: {
        start: 'Mitglieder sehen {{type}}-Einträge, für die gilt:',
        is: 'ist',
        and: 'und',
        or: 'oder',
        orWhere: '; oder für die gilt:',
        CURRENT_USER: 'der aktuelle Benutzer',
        THIS_GROUP: 'diese Gruppe',
        incomplete: 'Vervollständigen Sie jede Bedingung.',
      },
      examples: {
        show: 'Mit Beispielen prüfen',
        hide: 'Beispiele ausblenden',
        failed: 'Die Beispiele konnten nicht geladen werden.',
        none: 'Es gibt keine Instanzen dieses Typs zum Prüfen.',
        count_one: '{{visible}} von {{count}} Beispiel sichtbar',
        count_other: '{{visible}} von {{count}} Beispielen sichtbar',
        member: 'Anzeigen als',
        noMember: 'Diese Gruppe hat noch keine Mitglieder.',
        note: 'Angewendet wird nur diese Einschränkung, nicht die Zugriffsrechte oder andere Gruppen.',
        id: 'ID',
        sees: 'Mitglied sieht es',
        empty: 'Kein Wert',
        yes: 'Ja',
        no: 'Nein',
      },
    },
    warnings: {
      isPredefined:
        "Diese Gruppe ist vordefiniert und kann nicht geändert werden. Wenn Sie eine Gruppe mit leicht abweichenden Berechtigungen benötigen, erstellen Sie bitte eine neue Gruppe. Beachten Sie, dass die Namen 'Admin', 'Buyer', 'Contact', 'Requester' und 'Customers' für vordefinierte Gruppen reserviert sind.",
    },
  },
}
