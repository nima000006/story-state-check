import { OrdersTable } from './OrdersTable.jsx'
export default { title: 'Dashboard/Orders Table', component: OrdersTable }
export const Default = {}
export const Loading = { args: { state: 'loading' } }
export const Empty = { args: { state: 'empty' } }
export const Error = { args: { state: 'error' } }
