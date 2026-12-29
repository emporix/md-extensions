export default {
  titles: {
    main: 'Users And Groups',
    customerGroups: 'Groups',
  },
  buttons: {
    createUser: 'Create New User',
    createGroup: 'Create New Group',
  },
  warnings: {
    entraIdSyncEnabled:
      'Entra ID groups synchronization is enabled for this tenant. Employee access is managed in Entra ID. Manual user creation and group assignment or removal are disabled.',
  },
  tabs: {
    users: 'Users',
    groups: 'Groups',
  },
  users: {
    singular: 'User',
    plural: 'Users',
    tabs: {
      details: 'Details',
      access: 'Access',
    },
    tables: {
      users: {
        columns: {
          firstName: 'First Name',
          lastName: 'Last Name',
          email: 'User Email',
          accessType: 'Tenant Role',
          status: 'Status',
          department: 'Department',
        },
      },
    },
    forms: {
      user: {
        firstName: 'First Name',
        lastName: 'Last Name',
        contactEmail: 'Email Address',
        department: 'Department',
        preferredSite: 'Preferred Site',
        preferredLanguage: 'Preferred Language',
        preferredCurrency: 'Preferred Currency',
        status: 'Status',
        userGroups: 'User Groups',
        validFrom: 'Valid From',
      },
    },
    toasts: {
      createUser: {
        success: 'User successfully added',
        generalError: 'Error while creating user',
        conflictError: 'User with given email already exists.',
      },
      editUser: {
        success: 'User successfully edited',
        error: 'Error while editing user',
      },
      deleteUser: {
        success: 'User {{name}} successfully deleted',
        error: 'Error while deleting user {{name}}',
      },
      fetchUsers: {
        error: 'Error while fetching users',
      },
      fetchUser: {
        error: 'Error while fetching user',
      },
      fetchGroups: {
        error: 'Error while fetching groups',
      },
    },
  },
  groups: {
    plurals: {
      groups: {
        singular: 'Group',
        plural: 'Groups',
      },
      accessControls: {
        singular: 'Access control',
        plural: 'Access controls',
      },
    },
    titles: {
      addMembers: 'Available Unassigned Members',
      general: 'General',
      settings: 'Management Dashboard Settings',
      customerSettings: 'Customer Settings',
      accessControls: 'Access Controls Assignment',
      customerAccessControls: 'Customer Access Controls Assignment',
      availableAccessControls: 'Available Access Controls',
    },
    labels: {
      dcp: 'Digital Commerce',
      oe: 'Orchestration Engine',
      customer: 'Customer',
      access: 'Access',
      permissions: 'Permissions',
      restrictionAware: 'Site Aware',
    },
    buttons: {
      addMembers: 'Add Members',
      assignAccessControls: 'Assign Access Controls',
    },
    tabs: {
      details: 'Details',
      members: 'Members',
      restrictions: 'Custom instance restrictions',
    },
    tables: {
      groups: {
        columns: {
          name: 'Group Name',
        },
        actions: {
          addMembers: 'Add members',
        },
      },
      members: {
        emptyText: '{{name}} doesn’t have any member yet.',
        actions: {
          removeMember: 'Remove Member',
        },
        singular: 'Member',
        plural: 'Members',
      },
      accessControls: {
        emptyText: 'No access controls found',
        name: 'Name',
      },
      permissions: {
        columns: {
          siteAware: 'Site Aware',
          restrictionAware: 'Restriction Aware',
          viewer: 'Read',
          editor: 'Edit',
          manager: 'Manage',
          administrator: 'Administrate',
          legalEntityViewer: 'Read',
          legalEntityManager: 'Manage',
          legalEntityAdministrator: 'Administrate',
          legalEntitiesBuyer: 'Manage',
        },
      },
    },
    forms: {
      group: {
        id: 'Id',
        tooltip: {
          id: 'Unique Id of the user group. It will be generated if not provided.',
          restrictionsEmpty:
            'The restrictions list is empty. Please configure restrictions in the configuration service.',
        },
        name: 'Group Name',
        description: 'Group Description',
        company: 'Company',
        restrictions: 'Restrictions',
        sites: 'Sites',
        placeholder: {
          restrictions: 'Select restrictions',
          sites: 'Select sites',
        },
        role: {
          title: 'Role',
          labels: {
            standard: 'Standard',
            templates: 'Templates',
            viewer: 'Viewer',
            editor: 'Editor',
            manager: 'Manager',
            administrator: 'Administrator',
            vendor: 'Vendor',
          },
        },
        errors: {
          name: "Words 'Admin', 'Buyer', 'Contact', 'Requester' and 'Customers' are reserved for predefined groups.",
        },
      },
    },
    toasts: {
      createGroup: {
        success: 'Group successfully added',
        error: 'Error while creating group',
        conflictError: 'Group with id {{name}} already exists.',
      },
      editGroup: {
        success: 'Group successfully edited',
        error: 'Error while editing group',
      },
      deleteGroup: {
        success: 'Group {{name}} successfully deleted',
        error: 'Error while deleting group {{name}}',
      },
      fetchGroups: {
        error: 'Error while fetching groups',
      },
      fetchGroup: {
        error: 'Error while fetching group',
      },
      fetchUsers: {
        error: 'Error while fetching users',
      },
      fetchMembers: {
        error: 'Error while fetching members',
      },
      removeMember: {
        success: '{{name}} successfully removed from the group',
        error: 'Error while removing member',
      },
      addMember: {
        success: '{{name}} successfully added to the group',
        error: 'Error while adding member',
      },
      fetchTemplates: {
        error: 'Error while fetching templates',
      },
      fetchAccessControls: {
        error: 'Error while fetching access controls',
      },
      removeAccessControl: {
        success: 'Access control successfully removed from the group',
        error: 'Error while removing access control',
      },
    },
    dialogs: {
      conflict: {
        title: 'The group was changed',
        text: 'Someone else saved this group in the meantime, so your changes were not saved. Reloading shows the current group and discards your changes. You can copy your changes first; saving works again only after reloading.',
        reload: 'Reload',
        close: 'Close',
      },
      unassignDomain: {
        title: 'Unassign access controls?',
        text: 'Are you sure you want to unassign access controls from {{name}}?',
      },
      deleteGroupForce: {
        title: 'FORCE DELETE GROUP - THIS CAN NOT BE UNDONE!',
        text: 'Are you sure you want to delete {{name}} that has members?',
      },
    },
    tooltips: {
      restrictionAware:
        'Indicates which entities are restriction-aware. These entities can limit user access based on assigned restrictions.',
      siteAware:
        'Indicates which entities are site-aware. These entities can limit user access based on assigned sites.',
      viewer: {
        dcp: 'The users with read permission can only read. They cannot modify anything.',
        oe: 'The users with read permission can...',
      },
      legalEntityViewer: {
        dcp: 'The user must obtain read permission to access orders from that company.',
      },
      legalEntityManager: {
        dcp: 'The user must obtain manage permission to access user management of that company.',
      },
      editor: {
        oe: 'The users with edit permission can...',
      },
      manager: {
        dcp: 'The users with manage permission can read, create, edit and delete.',
        oe: 'The users with manage permission can...',
      },
      administrator: {
        oe: 'The users with admin permission can...',
      },
      legalEntityAdministrator: {
        dcp: 'The users with legal entity administrator permission can do an order without limit.',
      },
      legalEntitiesBuyer: {
        dcp: 'The users with legal entities buyer permission can do an order up to limit.',
      },
    },
    restrictions: {
      description:
        'Limit which custom instances members of this group see. A type without a restriction here is not limited by this group.',
      add: '+ Add restriction',
      emptyTitle: 'No restrictions yet',
      emptyText:
        'Without a restriction here, members get the access of this group in full, even if another of their groups is restricted.',
      searchNote:
        'Search may show nothing for a newly used field until it is indexed.',
      auditNote:
        'People who can read the audit log still see changes to all documents.',
      hint: 'Upper and lower case make no difference. A restriction counts only if every group that gives a member the same access is restricted. Several restrictions add up.',
      picker: {
        title: 'Choose a custom instance type',
        search: 'Search by name or ID',
        cancel: 'Cancel',
        noMatch: 'No other type matches.',
        noTypes: 'No custom instance types exist yet.',
        invalidId: 'This ID cannot be used in a restriction.',
        footer:
          'All custom instance types are listed. A new type appears here as soon as it is created.',
      },
      loading: 'Loading...',
      retry: 'Try again',
      typesFailed: 'Custom instance types could not be loaded.',
      fieldsFailed: 'The fields of this type could not be loaded.',
      noFields: 'This type has no text field a restriction could use.',
      noPermission:
        'You can see the stored restrictions but not change them: your account cannot read custom instance types and their schemas.',
      readOnly: {
        manage:
          'You cannot change groups, so these restrictions are read-only.',
        predefined:
          'This is a predefined group. It can be recreated by the system, so it cannot have restrictions.',
        legalEntity:
          'This group belongs to a legal entity. It does not apply when a user works for another company, so it cannot have restrictions.',
      },
      access: {
        label: 'Group access: {{access}}',
        none: 'none',
        read: 'read',
        edit: 'read and edit',
        editOnly: 'edit without read',
        unknown: 'unknown',
      },
      noAccess:
        'This group gives no access to this type, so this restriction has no effect.',
      conflicts: {
        title: 'Some restrictions will not apply',
        read_one:
          'The restriction of {{restricted}} on {{type}} won’t limit viewing, because {{groups}} gives access without a restriction.',
        read_other:
          'The restriction of {{restricted}} on {{type}} won’t limit viewing, because {{groups}} give access without a restriction.',
        manage_one:
          'The restriction of {{restricted}} on {{type}} won’t limit editing, because {{groups}} gives access without a restriction.',
        manage_other:
          'The restriction of {{restricted}} on {{type}} won’t limit editing, because {{groups}} give access without a restriction.',
        both_one:
          'The restriction of {{restricted}} on {{type}} won’t limit viewing or editing, because {{groups}} gives access without a restriction.',
        both_other:
          'The restriction of {{restricted}} on {{type}} won’t limit viewing or editing, because {{groups}} give access without a restriction.',
        unavailable:
          'We could not check whether the group restrictions will apply. You can still save.',
        unavailableAdd:
          'We could not check whether the group restrictions will apply. You can still add members.',
        unreadUsers: 'Restrictions could not be checked for these users',
        saveAnyway: 'Save anyway',
        addAnyway: 'Add anyway',
      },
      remove: 'Remove',
      removeLabel: 'Remove the restriction on {{type}}',
      removed:
        'The restriction on {{type}} is removed. After you save, this group no longer limits it.',
      undo: 'Undo',
      unsupported:
        'This restriction uses a form this screen cannot edit. It stays as it is.',
      where: 'where',
      and: 'and',
      or: 'or',
      alternative: 'Alternative {{number}}',
      condition: 'Condition {{number}}',
      field: 'Field',
      chooseField: 'Choose a field',
      inSchema: 'in {{schema}}',
      notOffered: '{{field}} (not in the schemas)',
      comparison: 'Comparison',
      operators: {
        in: 'is one of',
        CURRENT_USER: 'is the current user',
        THIS_GROUP: 'is this group',
      },
      values: 'Values',
      valuesPlaceholder: 'Type a value, press Enter',
      removeCondition: 'Remove condition',
      addCondition: '+ And another condition',
      addAlternative: '+ Or match something else',
      copy: 'Copy from another group',
      copyFailed: 'Other groups could not be loaded.',
      errors: {
        fieldMissing: 'Choose a field.',
        fieldInvalid: 'This field cannot be used. Choose another one.',
        valueMissing: 'Add at least one value.',
        valueTooLong: 'A value can have at most 128 characters.',
        valueControl: 'A value contains a character that is not allowed.',
        tooManyAlternatives: 'A restriction can have at most 10 alternatives.',
        tooManyConditions: 'An alternative can have at most 10 conditions.',
        tooManyValues: 'A restriction can have at most 200 values.',
      },
      sentence: {
        start: 'Members see {{type}} entries where',
        is: 'is',
        and: 'and',
        or: 'or',
        orWhere: '; or where',
        CURRENT_USER: 'the current user',
        THIS_GROUP: 'this group',
        incomplete: 'Complete every condition to finish.',
      },
      examples: {
        show: 'Check with examples',
        hide: 'Hide examples',
        failed: 'The examples could not be loaded.',
        none: 'There are no instances of this type to check.',
        count_one: '{{visible}} of {{count}} example visible',
        count_other: '{{visible}} of {{count}} examples visible',
        member: 'Show as',
        noMember: 'This group has no members yet.',
        note: 'Only this restriction is applied, not the access rights or other groups.',
        id: 'ID',
        sees: 'Member sees it',
        empty: 'No value',
        yes: 'Yes',
        no: 'No',
      },
    },
    warnings: {
      isPredefined:
        "This group is predefined and cannot be modified. If you need one with slightly different permissions, please create a new group. Remember that 'Admin', 'Buyer', 'Contact', 'Requester' and 'Customers' names are reserved for predefined groups.",
    },
  },
}
