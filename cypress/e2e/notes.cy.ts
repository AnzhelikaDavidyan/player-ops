const PLAYER_ID = 'PL-107809'
const editBox = 'textarea[aria-label="Edit note"]'

describe('Notes', () => {
  let id: string
  let text: string

  beforeEach(() => {
    id = `e2e-${Date.now()}`
    text = `Test note ${id}`
    cy.request('POST', '/api/notes', {
      id,
      playerId: PLAYER_ID,
      text,
      createdAt: new Date().toISOString(),
    })
    cy.visit(`/players/${PLAYER_ID}?tab=notes`)
  })

  afterEach(() => {
    cy.request({
      method: 'DELETE',
      url: `/api/notes/${id}`,
      failOnStatusCode: false,
    })
  })

  it('adds and deletes a note', () => {
    const added = `Added ${id}`

    cy.get('textarea#note-text').type(added)
    cy.contains('button', 'Add note').click()
    cy.contains('li', added).should('be.visible')

    cy.contains('li', added).contains('button', 'Delete').click()
    cy.contains('li', added).should('not.exist')
  })

  it('edits a note', () => {
    cy.contains('li', text).contains('button', 'Edit').click()
    cy.contains('button', 'Save').should('be.disabled')

    cy.get(editBox).clear().type(`Changed ${id}`)
    cy.contains('button', 'Save').click()

    cy.contains('li', `Changed ${id}`).should('be.visible')
    cy.get(editBox).should('not.exist')
  })

  it('keeps the text when saving fails', () => {
    cy.intercept('PATCH', '/api/notes/*', { forceNetworkError: true })

    cy.contains('li', text).contains('button', 'Edit').click()
    cy.get(editBox).type(' changed')
    cy.contains('button', 'Save').click()

    cy.contains('[role="alert"]', 'Could not save the note').should(
      'be.visible',
    )
    cy.get(editBox).should('have.value', `${text} changed`)
  })
})
