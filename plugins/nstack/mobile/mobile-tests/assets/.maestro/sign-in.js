// The user of the flow: a new user for each flow, made by the Worker of the run.
// The flow gives `output.session` to the app as a launch argument, and to each `http.post` as the cookie.
const response = http.post(API_URL + '/e2e/users', { body: JSON.stringify({}) })
output.session = json(response.body).session
